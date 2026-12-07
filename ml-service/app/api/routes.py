from fastapi import APIRouter, HTTPException
from app.models.predict import predictor
from app.schemas.transaction import BatchPredictionRequest, BatchPredictionResponse

router = APIRouter(prefix="/predict", tags=["Predictions"])


@router.post("/batch", response_model=BatchPredictionResponse)
def predict_transactions_batch(payload: BatchPredictionRequest):
    try:
        results = predictor.predict_batch(payload.transactions)
        return BatchPredictionResponse(
            count=len(results),
            model_version=predictor.model_version,
            predictions=results,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(exc)}")