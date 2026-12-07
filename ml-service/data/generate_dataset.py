import numpy as np
import pandas as pd
from pathlib import Path

RNG = np.random.default_rng(42)
N_SAMPLES = 10000
FRAUD_RATIO = 0.025  # 2.5% fraud (realistic severe class imbalance)

CATEGORIES = ["Groceries", "Dining", "Utilities", "Travel", "Electronics", "Luxury", "Crypto_Exchange"]
TX_TYPES = ["POS", "UPI", "ONLINE", "ATM"]
CITIES = ["Chennai", "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune"]


def generate_transactions(n_samples: int = N_SAMPLES, fraud_ratio: float = FRAUD_RATIO) -> pd.DataFrame:
    n_fraud = int(n_samples * fraud_ratio)
    n_legit = n_samples - n_fraud

    # --- 1. Legitimate Transactions (97.5%) ---
    legit_avg_amt = RNG.lognormal(mean=7.4, sigma=0.7, size=n_legit)  # ~₹1,600 median baseline
    legit_ratio = RNG.lognormal(mean=0.0, sigma=0.45, size=n_legit)   # usually ~0.6x to 2.0x baseline
    legit_amount = np.round(legit_avg_amt * legit_ratio, 2)

    legit_df = pd.DataFrame({
        "transaction_id": [f"TXN{100000 + i}" for i in range(n_legit)],
        "account_id": [f"ACC{RNG.integers(1000, 1500)}" for _ in range(n_legit)],
        "amount": legit_amount,
        "account_avg_amount": np.round(legit_avg_amt, 2),
        "amount_to_avg_ratio": np.round(legit_amount / legit_avg_amt, 2),
        "tx_count_24h": RNG.poisson(lam=1.8, size=n_legit) + 1,
        "tx_hour": RNG.choice(range(24), size=n_legit, p=_legit_hour_probs()),
        "is_new_location": RNG.binomial(1, 0.08, size=n_legit),  # 8% travel/new city normally
        "merchant_category": RNG.choice(CATEGORIES, size=n_legit, p=[0.28, 0.24, 0.18, 0.12, 0.10, 0.05, 0.03]),
        "transaction_type": RNG.choice(TX_TYPES, size=n_legit, p=[0.35, 0.40, 0.18, 0.07]),
        "location": RNG.choice(CITIES, size=n_legit),
        "is_fraud": 0,
    })

    # --- 2. Fraudulent Transactions (2.5%) ---
    fraud_avg_amt = RNG.lognormal(mean=7.3, sigma=0.65, size=n_fraud)
    # Fraud spikes spending 4x to 25x above account baseline
    fraud_ratio_mult = RNG.uniform(4.0, 25.0, size=n_fraud)
    fraud_amount = np.round(fraud_avg_amt * fraud_ratio_mult, 2)

    fraud_df = pd.DataFrame({
        "transaction_id": [f"TXN{100000 + n_legit + i}" for i in range(n_fraud)],
        "account_id": [f"ACC{RNG.integers(1000, 1500)}" for _ in range(n_fraud)],
        "amount": fraud_amount,
        "account_avg_amount": np.round(fraud_avg_amt, 2),
        "amount_to_avg_ratio": np.round(fraud_amount / fraud_avg_amt, 2),
        "tx_count_24h": RNG.integers(4, 15, size=n_fraud),  # velocity burst
        "tx_hour": RNG.choice([0, 1, 2, 3, 4, 22, 23, 14, 15], size=n_fraud),
        "is_new_location": RNG.binomial(1, 0.72, size=n_fraud),  # 72% from unfamiliar city
        "merchant_category": RNG.choice(CATEGORIES, size=n_fraud, p=[0.03, 0.04, 0.03, 0.12, 0.33, 0.25, 0.20]),
        "transaction_type": RNG.choice(TX_TYPES, size=n_fraud, p=[0.08, 0.12, 0.68, 0.12]),
        "location": RNG.choice(CITIES, size=n_fraud),
        "is_fraud": 1,
    })

    # Combine and shuffle rows
    full_df = pd.concat([legit_df, fraud_df], ignore_index=True)
    full_df = full_df.sample(frac=1.0, random_state=42).reset_index(drop=True)
    return full_df


def _legit_hour_probs():
    # Low activity 1 AM - 5 AM, peak daytime/evening activity
    weights = np.array([
        0.015, 0.008, 0.005, 0.005, 0.008, 0.015,
        0.030, 0.045, 0.055, 0.065, 0.070, 0.070,
        0.075, 0.070, 0.065, 0.060, 0.060, 0.065,
        0.065, 0.055, 0.040, 0.025, 0.018, 0.016
    ])
    return weights / weights.sum()


if __name__ == "__main__":
    output_dir = Path(__file__).resolve().parent
    df = generate_transactions()

    # Save full training dataset + a smaller 50-row sample CSV for testing Node.js CSV uploads later
    df.to_csv(output_dir / "transactions_train.csv", index=False)
    df.drop(columns=["is_fraud"]).head(50).to_csv(output_dir / "sample_upload.csv", index=False)

    print("=== Dataset Generated ===")
    print(f"Total rows: {len(df)}")
    print("\nClass distribution:")
    print(df["is_fraud"].value_counts(normalize=True).mul(100).round(2).astype(str) + "%")
    print("\nMean feature comparison (Legit vs Fraud):")
    print(df.groupby("is_fraud")[["amount", "amount_to_avg_ratio", "tx_count_24h", "is_new_location"]].mean().round(2))