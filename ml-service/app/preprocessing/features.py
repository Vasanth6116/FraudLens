from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

NUMERICAL_FEATURES = [
    "amount",
    "account_avg_amount",
    "amount_to_avg_ratio",
    "tx_count_24h",
    "tx_hour",
    "is_new_location",
]

CATEGORICAL_FEATURES = [
    "merchant_category",
    "transaction_type",
]

ALL_FEATURES = NUMERICAL_FEATURES + CATEGORICAL_FEATURES


def build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERICAL_FEATURES),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL_FEATURES),
        ],
        remainder="drop",
    )