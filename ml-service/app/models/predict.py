from pathlib import Path
from typing import List
import joblib
import numpy as np
import pandas as pd
from app.schemas.transaction import PredictionResult, TransactionInput

ARTIFACT_PATH = Path(__file__).resolve().parent / "fraud_model.pkl"


class FraudPredictor:
    def __init__(self, artifact_path: Path = ARTIFACT_PATH):
        if not artifact_path.exists():
            raise FileNotFoundError(
                f"Model artifact not found at {artifact_path}. Run `python app/models/train.py` first."
            )
        bundle = joblib.load(artifact_path)
        self.model_version: str = bundle["model_version"]
        self.preprocessor = bundle["preprocessor"]
        self.rf_model = bundle["rf_model"]
        self.iso_forest = bundle["iso_forest"]
        self.p05: float = bundle["iso_bounds"]["p05"]
        self.p95: float = bundle["iso_bounds"]["p95"]
        self.features: List[str] = bundle["features"]

    def _normalize_anomaly_scores(self, raw_scores: np.ndarray) -> np.ndarray:
        """
        Maps Isolation Forest decision_function (lower = more anomalous) into [0.0, 1.0]
        using training percentiles p05 (1.0 = severe anomaly) and p95 (0.0 = normal).
        """
        denom = max(self.p95 - self.p05, 1e-6)
        scaled = (self.p95 - raw_scores) / denom
        return np.clip(scaled, 0.0, 1.0)

    @staticmethod
    def _classify_risk(risk_score: int) -> str:
        if risk_score >= 70:
            return "HIGH_RISK"
        if risk_score >= 40:
            return "MEDIUM_RISK"
        return "LOW_RISK"

    @staticmethod
    def _explain_transaction(row: pd.Series, fraud_prob: float, anomaly_score: float) -> List[str]:
        reasons: List[str] = []

        ratio = row["amount_to_avg_ratio"]
        if ratio >= 4.0:
            reasons.append(
                f"Transaction amount (₹{row['amount']:,.0f}) is {ratio:.1f}x higher than account average (₹{row['account_avg_amount']:,.0f})"
            )
        elif ratio >= 2.5:
            reasons.append(
                f"Elevated spend: {ratio:.1f}x above account baseline average"
            )

        if row["tx_count_24h"] >= 4:
            reasons.append(
                f"High 24-hour velocity: {int(row['tx_count_24h'])} transactions recorded on this account"
            )

        if int(row["is_new_location"]) == 1:
            reasons.append(
                f"Unfamiliar location ({row['location']}) differs from account's primary city"
            )

        if int(row["tx_hour"]) in (0, 1, 2, 3, 4, 23):
            reasons.append(
                f"Unusual late-night transaction hour ({int(row['tx_hour']):02d}:00)"
            )

        if row["merchant_category"] in ("Crypto_Exchange", "Luxury", "Electronics") and row["transaction_type"] == "ONLINE":
            reasons.append(
                f"High-risk online channel for {row['merchant_category']} merchant category"
            )

        if anomaly_score >= 0.75 and not reasons:
            reasons.append("Multivariate behavioral outlier detected by Isolation Forest")

        if not reasons:
            reasons.append("Transaction aligns with normal historical account behavior")

        return reasons

    def predict_batch(self, transactions: List[TransactionInput]) -> List[PredictionResult]:
        records = [tx.model_dump() for tx in transactions]
        df = pd.DataFrame(records)

        # Compute engineered ratio feature identically to training
        df["amount_to_avg_ratio"] = np.round(df["amount"] / df["account_avg_amount"], 2)

        X_processed = self.preprocessor.transform(df[self.features])

        # Model 1: Supervised Random Forest fraud probability
        fraud_probs = self.rf_model.predict_proba(X_processed)[:, 1]

        # Model 2: Unsupervised Isolation Forest normalized anomaly score
        raw_iso = self.iso_forest.decision_function(X_processed)
        anomaly_scores = self._normalize_anomaly_scores(raw_iso)

        # Calibrated Risk Engine: 75% supervised probability + 25% unsupervised anomaly
        combined_scores = np.round((0.75 * fraud_probs + 0.25 * anomaly_scores) * 100).astype(int)
        combined_scores = np.clip(combined_scores, 0, 100)

        results: List[PredictionResult] = []
        for idx, row in df.iterrows():
            f_prob = round(float(fraud_probs[idx]), 4)
            a_score = round(float(anomaly_scores[idx]), 4)
            r_score = int(combined_scores[idx])

            results.append(
                PredictionResult(
                    transaction_id=row["transaction_id"],
                    fraud_probability=f_prob,
                    anomaly_score=a_score,
                    risk_score=r_score,
                    prediction=self._classify_risk(r_score),
                    reasons=self._explain_transaction(row, f_prob, a_score),
                    model_version=self.model_version,
                )
            )

        return results


# Singleton instance loaded once at service startup
predictor = FraudPredictor()