# FraudLens — Institutional Fintech Fraud Detection & Investigation Platform

**FraudLens** is a full-stack transaction monitoring, risk scoring, and fraud investigation platform built for modern payment operations. It combines a **Modular Monolith backend** (Node.js, Express 5, MongoDB) with an isolated **Hybrid Machine Learning microservice** (Python, FastAPI, Scikit-learn) and an institutional **Risk Operations Console** (React, Vite, Tailwind CSS) to ingest batch transactions, detect anomalous behavior, generate explainable risk scores, and maintain immutable compliance audit trails.

---

## Core Capabilities

- **Batch CSV Ingestion & Idempotent Deduplication:** Parses, validates (row-level Zod schemas), deduplicates (`transaction_id`), and persists transaction batches in single round-trip `bulkWrite` operations.
- **Hybrid Dual-Model ML Risk Engine:** Combines a supervised **Random Forest Classifier** (trained on imbalanced fraud patterns) with an unsupervised **Isolation Forest** anomaly detector (normalized via training `p05`/`p95` bounds) to catch both known fraud signatures and zero-day behavioral outliers.
- **Explainable Risk Factors:** Translates raw model probabilities and behavioral signals (amount-to-average spikes, 24-hour velocity, late-night activity, unfamiliar locations, high-risk merchant categories) into human-readable analyst explanations.
- **Graceful Degradation & Timeout Protection:** Enforces strict HTTP timeouts (`5s`) between Node.js and FastAPI; if the ML service is unreachable, transactions safely persist as `PENDING` and can be retroactively scored via `POST /api/transactions/rescore-pending`.
- **Automated Alert Generation & Case Management:** Automatically creates prioritized alerts for `MEDIUM_RISK` and `HIGH_RISK` transactions, routing them to an analyst triage workbench.
- **Immutable Compliance Audit Trail:** Records every analyst status transition (`OPEN` → `Under Investigation` → `Confirmed Fraud` / `False Positive` / `Resolved`) with timestamps, analyst identity, and mandatory rationale notes.

---

## System Architecture

FraudLens separates transactional state management and compliance workflows from CPU-bound machine learning inference via RESTful microservice boundaries:

```mermaid
flowchart LR
    Analyst([Risk Analyst]) -->|HTTPS / JWT| UI[React Risk Console\nVite + Tailwind CSS :5173]
    UI -->|REST API / Bearer Token| API[Node.js Modular Monolith\nExpress 5 + Zod :5000]
    API <-->|Mongoose ODM| DB[(MongoDB\nTransactions, Alerts,\nInvestigations, Users)]
    API -->|POST /predict/batch\n5s Timeout + Fallback| ML[Python ML Microservice\nFastAPI + Scikit-learn :8000]
    ML -->|Inference| Models[Random Forest +\nIsolation Forest Artifacts]
```

### Request & Scoring Lifecycle
1. **Ingestion:** An analyst uploads a transaction CSV via the React console (`multipart/form-data`).
2. **Validation & Persistence:** Express validates headers and row schemas with Zod, deduplicates against existing `transaction_id` records, and inserts clean records into MongoDB.
3. **Batch Inference:** Express dispatches newly inserted transactions to the FastAPI `/predict/batch` endpoint.
4. **Hybrid Calibration:** FastAPI computes a unified risk score (`0–100`):
   $$\text{Risk Score} = \text{round}\big((0.75 \times P_{\text{RandomForest}} + 0.25 \times S_{\text{IsolationForest}}) \times 100\big)$$
   - `0 – 39`: `LOW_RISK`
   - `40 – 69`: `MEDIUM_RISK` (Generates `MEDIUM` Alert)
   - `70 – 100`: `HIGH_RISK` (Generates `HIGH` Alert)
5. **Triage & Audit:** Analysts inspect flagged transactions, review feature-backed explanations, and commit adjudication decisions to an append-only audit log.

---

## Tech Stack & Engineering Rationale

| Layer | Technologies | Architectural Rationale |
| :--- | :--- | :--- |
| **Frontend Console** | React 19, Vite, Tailwind CSS v4, Axios, Lucide React | High-density dark-mode SOC interface with centralized Axios JWT interceptors and fast client-side state transitions. |
| **Core Backend** | Node.js, Express 5, Mongoose, Zod, Multer, JWT | Modular monolith design keeps domain boundaries clean (`auth`, `transactions`, `alerts`, `investigations`, `analytics`) while avoiding premature distributed-system overhead. |
| **Database** | MongoDB | Flexible document model stores variable-length ML explanation arrays and append-only investigation audit trails alongside compound indexes for fast filtering. |
| **ML Microservice** | Python 3.11+, FastAPI, Scikit-learn, Pandas, Joblib | Decouples Python data-science dependencies from Node.js I/O; FastAPI provides automatic Pydantic schema validation and low-latency batch scoring. |

---

## Monorepo Structure

```text
FraudLens/
├── backend/                  # Node.js + Express 5 Modular Monolith
│   ├── src/
│   │   ├── config/           # Fail-fast env validation (Zod) & MongoDB connection
│   │   ├── middlewares/      # JWT auth guard, Zod validation, Multer, error handler
│   │   ├── modules/          # auth, transactions, alerts, investigations, analytics
│   │   ├── services/         # FastAPI HTTP client with timeout & fallback logic
│   │   ├── app.js            # Express middleware & route mounting
│   │   └── server.js         # Server bootstrap & graceful shutdown
│   └── package.json
├── ml-service/               # Python + FastAPI ML Scoring Engine
│   ├── app/
│   │   ├── main.py           # FastAPI endpoints (/health, /predict/batch)
│   │   ├── predictor.py      # Dual-model inference, calibration & reason engine
│   │   └── schemas.py        # Pydantic request/response contracts
│   ├── scripts/
│   │   ├── generate_data.py  # Synthetic imbalanced fintech dataset generator
│   │   └── train.py          # Preprocessing pipeline, RF + IF training & artifacts
│   ├── artifacts/            # Serialized .joblib models & normalization bounds
│   └── requirements.txt
├── frontend/                 # React + Vite Analyst Dashboard
│   ├── src/
│   │   ├── api/              # Axios client with Bearer token & 401 interceptors
│   │   ├── components/       # AuthScreen, OverviewAndUpload, TransactionExplorer, AlertWorkbench
│   │   └── App.jsx
│   └── package.json
└── README.md
```

---

## Local Setup & Running All 3 Services

### Prerequisites
- **Node.js** `v20+` and `npm`
- **Python** `3.10+` and `pip`
- **MongoDB** running locally (`mongodb://localhost:27017`) or a **MongoDB Atlas** URI

---

### 1. Start the Python ML Microservice (`Port 8000`)

```bash
cd ml-service
python -m venv .venv

# Activate virtual environment:
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt

# Generate synthetic training data & train dual models (first-time setup):
python scripts/generate_data.py
python scripts/train.py

# Launch FastAPI server:
uvicorn app.main:app --reload --port 8000
```
Verify ML health at `http://localhost:8000/health`.

---

### 2. Start the Node.js Backend API (`Port 5000`)

Open a second terminal:

```bash
cd backend
npm install
```

Create a `backend/.env` file:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/fraudlens
JWT_SECRET=replace_with_a_strong_32_char_secret_key
JWT_EXPIRES_IN=7d
ML_SERVICE_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)
ML_SERVICE_TIMEOUT_MS=5000
CORS_ORIGIN=http://localhost:5173
```

Start the Express server:
```bash
npm run dev
```
Verify API health at `http://localhost:5000/api/health`.

---

### 3. Start the React Analyst Console (`Port 5173`)

Open a third terminal:

```bash
cd frontend
npm install
```

Create a `frontend/.env` file:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server:
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser, register an analyst account, and upload a transaction CSV batch.

---

## Sample CSV Ingestion Schema

Uploaded `.csv` files must contain the following headers:

| Column | Type | Description | Example |
| :--- | :--- | :--- | :--- |
| `transaction_id` | `string` | Unique idempotency key for the transaction | `TXN200102` |
| `account_id` | `string` | Customer account identifier | `ACC1189` |
| `amount` | `number` | Transaction amount (`> 0`) | `68500.00` |
| `account_avg_amount` | `number` | Historical rolling average spend (`>= 0`) | `2400.00` |
| `tx_count_24h` | `integer` | Number of transactions in trailing 24 hours (`>= 0`) | `8` |
| `tx_hour` | `integer` | Hour of transaction in 24-hour format (`0–23`) | `2` |
| `is_new_location` | `0 \| 1` | Whether the location deviates from account baseline | `1` |
| `merchant_category` | `string` | Merchant vertical (`Groceries`, `Electronics`, `Crypto_Exchange`, etc.) | `Electronics` |
| `transaction_type` | `string` | Payment rail (`UPI`, `ONLINE`, `POS`, `ATM`) | `ONLINE` |
| `location` | `string` | City or jurisdiction | `Mumbai` |

### Sample CSV Snippet
```csv
transaction_id,account_id,amount,account_avg_amount,tx_count_24h,tx_hour,is_new_location,merchant_category,transaction_type,location
TXN200101,ACC1104,850.00,1200.00,1,11,0,Groceries,UPI,Chennai
TXN200102,ACC1189,68500.00,2400.00,8,2,1,Electronics,ONLINE,Mumbai
TXN200104,ACC1312,92000.00,3100.00,11,1,1,Crypto_Exchange,ONLINE,Delhi
```

---

## Core API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Backend service liveness check |
| `POST` | `/api/auth/register` | Public | Register a new fraud analyst account |
| `POST` | `/api/auth/login` | Public | Authenticate analyst & issue JWT |
| `GET` | `/api/auth/me` | Bearer | Retrieve current authenticated analyst profile |
| `POST` | `/api/transactions/upload` | Bearer | Ingest CSV batch, deduplicate, and score via ML service |
| `GET` | `/api/transactions` | Bearer | Paginated transaction explorer with risk & text filters |
| `POST` | `/api/transactions/rescore-pending` | Bearer | Retry ML scoring for any un-scored `PENDING` records |
| `GET` | `/api/alerts` | Bearer | Prioritized fraud alert queue (`OPEN`, `Under Investigation`, etc.) |
| `GET` | `/api/investigations/:alertId` | Bearer | Fetch investigation state & immutable audit trail for an alert |
| `PATCH` | `/api/investigations/:alertId` | Bearer | Record analyst determination & append compliance audit entry |
| `GET` | `/api/analytics/overview` | Bearer | Aggregated KPIs, risk distribution, and category exposure |