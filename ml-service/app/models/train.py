import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.model_selection import train_test_split

# Allow running directly via `python app/models/train.py`
sys.path.append(str(Path(__file__).resolve().parents[2]))
from app.preprocessing.features import ALL_FEATURES, build_preprocessor

DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "transactions_train.csv"
ARTIFACT_PATH = Path(__file__).resolve().parent / "fraud_model.pkl"
MODEL_VERSION = "v1.0.0-rf-if"


def train_and_evaluate():
    df = pd.read_csv(DATA_PATH)
    X = df[ALL_FEATURES]
    y = df["is_fraud"]

    # Stratified split preserves the 2.5% fraud rate in both train and test sets
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    # 1. Fit preprocessor strictly on training data
    preprocessor = build_preprocessor()
    X_train_processed = preprocessor.fit_transform(X_train)
    X_test_processed = preprocessor.transform(X_test)

    # 2. Train Supervised Random Forest with class_weight="balanced"
    rf_model = RandomForestClassifier(
        n_estimators=150,
        max_depth=12,
        min_samples_leaf=4,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    rf_model.fit(X_train_processed, y_train)

    # 3. Train Unsupervised Isolation Forest
    iso_forest = IsolationForest(
        n_estimators=150,
        contamination=0.025,
        random_state=42,
        n_jobs=-1,
    )
    iso_forest.fit(X_train_processed)

    # Compute calibration bounds on training decision_function for [0, 1] normalization
    train_raw_scores = iso_forest.decision_function(X_train_processed)
    iso_p05 = float(np.percentile(train_raw_scores, 5))   # strong anomaly boundary
    iso_p95 = float(np.percentile(train_raw_scores, 95))  # normal boundary

    # 4. Evaluate Random Forest on held-out Test Set
    y_pred = rf_model.predict(X_test_processed)
    y_proba = rf_model.predict_proba(X_test_processed)[:, 1]

    precision, recall, f1, _ = precision_recall_fscore_support(y_test, y_pred, average="binary")
    pr_auc = average_precision_score(y_test, y_proba)
    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
    fpr = fp / (fp + tn)

    print("=== Random Forest Test Evaluation (2,000 held-out transactions) ===")
    print(f"Precision : {precision:.4f}  (of flagged txns, how many were truly fraud)")
    print(f"Recall    : {recall:.4f}  (of all actual frauds, how many did we catch)")
    print(f"F1-Score  : {f1:.4f}")
    print(f"PR-AUC    : {pr_auc:.4f}")
    print(f"FPR       : {fpr:.4f}  ({fp} false positives out of {tn + fp} legit txns)")
    print(f"Confusion Matrix -> TP: {tp}, FP: {fp}, TN: {tn}, FN: {fn}\n")
    print(classification_report(y_test, y_pred, target_names=["Legitimate", "Fraud"]))

    # 5. Bundle everything needed for deterministic inference
    artifact = {
        "model_version": MODEL_VERSION,
        "preprocessor": preprocessor,
        "rf_model": rf_model,
        "iso_forest": iso_forest,
        "iso_bounds": {"p05": iso_p05, "p95": iso_p95},
        "features": ALL_FEATURES,
    }
    joblib.dump(artifact, ARTIFACT_PATH)
    print(f"Saved trained model bundle to: {ARTIFACT_PATH}")


if __name__ == "__main__":
    train_and_evaluate()