from datetime import datetime, timezone
from fastapi import FastAPI

app = FastAPI(
    title="FraudLens ML Service",
    description="Anomaly detection and fraud risk scoring microservice",
    version="0.1.0",
)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "fraudlens-ml-service",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }