# API Documentation — FraudLens

## Base URLs & Authentication
- **Backend API Base URL:** `http://localhost:5000/api`
- **ML Microservice Base URL:** `http://localhost:8000`
- **Authentication:** Protected endpoints require an HTTP `Authorization` header:
  ```http
  Authorization: Bearer <jwt_token>
  ```
- **Standard Envelope:** All backend responses follow a uniform JSON structure:
  ```json
  {
    "success": true,
    "message": "Descriptive status message",
    "data": {}
  }
  ```

---

## 1. System Health

### `GET /api/health` (Public)
Verifies Node.js API liveness.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "FraudLens API is healthy",
    "data": { "status": "UP", "timestamp": "2026-12-07T15:30:00.000Z" }
  }
  ```

---

## 2. Analyst Authentication (`/api/auth`)

### `POST /api/auth/register` (Public)
Creates a new fraud analyst account.
- **Request Body:**
  ```json
  {
    "name": "Vasanth JP",
    "email": "vasanth@fraudlens.io",
    "password": "Password123"
  }
  ```
- **Response (`201 Created`):** Returns `{ user, token }`.

### `POST /api/auth/login` (Public)
Authenticates analyst credentials and issues a signed JWT.
- **Request Body:**
  ```json
  {
    "email": "vasanth@fraudlens.io",
    "password": "Password123"
  }
  ```
- **Response (`200 OK`):** Returns `{ user, token }`.

### `GET /api/auth/me` (Protected)
Returns the currently authenticated analyst's profile.

---

## 3. Transaction Ingestion & Explorer (`/api/transactions`)

### `POST /api/transactions/upload` (Protected)
Ingests a batch `.csv` file (`multipart/form-data`, field name: `file`), validates rows, deduplicates by `transaction_id`, runs ML scoring, and generates alerts.
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "CSV batch processed successfully",
    "data": {
      "summary": {
        "totalRows": 20,
        "insertedCount": 20,
        "duplicateCount": 0,
        "invalidCount": 0,
        "ml": {
          "mlStatus": "SCORED",
          "scoredCount": 20,
          "alertsCreated": 7,
          "latencyMs": 142
        }
      }
    }
  }
  ```

### `GET /api/transactions` (Protected)
Retrieves paginated transactions with optional risk filtering and text search.
- **Query Parameters:**
  - `page` (default: `1`)
  - `limit` (default: `20`, max: `100`)
  - `prediction` (`LOW_RISK` | `MEDIUM_RISK` | `HIGH_RISK` | `PENDING`)
  - `search` (matches `transaction_id`, `account_id`, `merchant_category`, or `location`)

### `POST /api/transactions/rescore-pending` (Protected)
Queries all transactions with `prediction: "PENDING"`, dispatches them to the ML microservice, updates scores via `bulkWrite`, and creates alerts for newly flagged records.

---

## 4. Alerts & Compliance Investigations (`/api/alerts`, `/api/investigations`)

### `GET /api/alerts` (Protected)
Returns prioritized alerts sorted by `risk_score` descending and creation time descending.
- **Query Parameters:** `page`, `limit`, `status`, `severity`.

### `GET /api/investigations/:alertId` (Protected)
Fetches the investigation record and full compliance audit history for a specific alert.

### `PATCH /api/investigations/:alertId` (Protected)
Updates an alert's investigation status and appends an immutable entry to `auditTrail`.
- **Request Body:**
  ```json
  {
    "status": "Confirmed Fraud",
    "notes": "Confirmed account takeover via unverified device in new city at 02:00 AM."
  }
  ```
- **Allowed Status Values:** `Under Investigation`, `Confirmed Fraud`, `False Positive`, `Resolved`.

---

## 5. Executive Analytics (`/api/analytics`)

### `GET /api/analytics/overview` (Protected)
Aggregates platform-wide KPIs via MongoDB `$facet` pipelines:
- `kpis`: Total monitored transactions, total financial volume, average risk score.
- `riskDistribution`: Counts grouped by `LOW_RISK`, `MEDIUM_RISK`, `HIGH_RISK`, `PENDING`.
- `alertsByStatus`: Counts grouped by alert workflow state.
- `flaggedByCategory`: Medium/High-risk transaction count and volume grouped by `merchant_category`.

---

## 6. ML Microservice Contract (FastAPI `:8000`)

### `POST /predict/batch`
Accepts a JSON array of normalized transaction feature objects and returns calibrated risk scores and explanations.
- **Request Body:**
  ```json
  {
    "transactions": [
      {
        "transaction_id": "TXN200102",
        "account_id": "ACC1189",
        "amount": 68500.0,
        "account_avg_amount": 2400.0,
        "tx_count_24h": 8,
        "tx_hour": 2,
        "is_new_location": 1,
        "merchant_category": "Electronics",
        "transaction_type": "ONLINE",
        "location": "Mumbai"
      }
    ]
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "predictions": [
      {
        "transaction_id": "TXN200102",
        "fraud_probability": 0.912,
        "anomaly_score": 0.845,
        "risk_score": 90,
        "prediction": "HIGH_RISK",
        "reasons": [
          "Transaction amount is 28.5x higher than account historical average",
          "High 24-hour transaction velocity (8 transactions)",
          "Late-night transaction activity (02:00 hrs)",
          "Transaction originated from an unfamiliar location"
        ]
      }
    ]
  }
  ```