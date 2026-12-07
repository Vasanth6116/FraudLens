from typing import List, Literal
from pydantic import BaseModel, Field


class TransactionInput(BaseModel):
    transaction_id: str = Field(..., min_length=1, examples=["TXN1001"])
    account_id: str = Field(..., min_length=1, examples=["ACC1042"])
    amount: float = Field(..., gt=0, examples=[48500.0])
    account_avg_amount: float = Field(..., gt=0, examples=[2100.0])
    tx_count_24h: int = Field(default=1, ge=1, examples=[6])
    tx_hour: int = Field(default=12, ge=0, le=23, examples=[2])
    is_new_location: int = Field(default=0, ge=0, le=1, examples=[1])
    merchant_category: str = Field(..., min_length=1, examples=["Electronics"])
    transaction_type: str = Field(..., min_length=1, examples=["ONLINE"])
    location: str = Field(default="Unknown", examples=["Mumbai"])


class BatchPredictionRequest(BaseModel):
    transactions: List[TransactionInput] = Field(..., min_length=1, max_length=5000)


class PredictionResult(BaseModel):
    transaction_id: str
    fraud_probability: float
    anomaly_score: float
    risk_score: int
    prediction: Literal["LOW_RISK", "MEDIUM_RISK", "HIGH_RISK"]
    reasons: List[str]
    model_version: str


class BatchPredictionResponse(BaseModel):
    count: int
    model_version: str
    predictions: List[PredictionResult]