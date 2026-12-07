from datetime import datetime, timezone
from fastapi import FastAPI
from app.api.routes import router as prediction_router
from app.models.predict import predictor

app = FastAPI(
    title="FraudLens ML Service",
    description="Anomaly detection and fraud risk scoring microservice",
    version=predictor.model_version,
)

app.include_router(prediction_router)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "fraudlens-ml-service",
        "model_version": predictor.model_version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }