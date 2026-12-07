# System Architecture — FraudLens

## 1. Architectural Pattern: Modular Monolith + ML Microservice

FraudLens adopts a **Modular Monolith** for core business workflows (authentication, CSV ingestion, alert orchestration, compliance investigations, and executive analytics) paired with an isolated **Python ML Microservice** for CPU-bound machine learning inference.

### Why This Topology?
- **Operational Simplicity:** Core transactional domains share a single Express runtime and MongoDB connection pool, avoiding distributed transaction overhead during early-stage development.
- **Runtime Specialization:** Isolating Python (`FastAPI`, `Scikit-learn`, `Pandas`) from Node.js prevents heavy matrix computations from blocking the Node.js event loop and enables independent scaling of inference workers.
- **Strict Contract Boundaries:** Communication between Node.js and FastAPI occurs exclusively over versioned REST payloads validated by **Zod** (Node) and **Pydantic** (Python).

```mermaid
flowchart TB
    subgraph Client ["Client Layer (:5173)"]
        UI[React 19 + Vite + Tailwind Console]
    end

    subgraph Core ["Node.js Modular Monolith (:5000)"]
        GW[Express 5 Router + JWT Guard + Rate/Error Middleware]
        M1[Auth Module]
        M2[Transactions & CSV Ingestion Module]
        M3[Alerts & Investigation Module]
        M4[Analytics Module]
        MLC[ML HTTP Client\n5s Timeout + Graceful Fallback]
    end

    subgraph Data ["Persistence Layer"]
        DB[(MongoDB\nCompound Indexes + Audit Trails)]
    end

    subgraph ML ["Python ML Microservice (:8000)"]
        FA[FastAPI Inference Server]
        PIPE[ColumnTransformer Preprocessor]
        RF[Random Forest Classifier\nSupervised]
        IF[Isolation Forest\nUnsupervised Anomaly]
    end

    UI -->|REST / Bearer JWT| GW
    GW --> M1 & M2 & M3 & M4
    M1 & M2 & M3 & M4 <--> DB
    M2 --> MLC
    MLC -->|POST /predict/batch| FA
    FA --> PIPE --> RF & IF
```

---

## 2. End-to-End Ingestion & Scoring Pipeline

1. **Streamed Memory Parsing:** `POST /api/transactions/upload` accepts `.csv` files via `Multer` (memory storage) and parses rows using `csv-parse`.
2. **Row-Level Validation:** Every record is validated against a strict Zod schema (`amount > 0`, valid `tx_hour` `0–23`, normalized strings). Malformed rows are isolated and reported in the upload summary without aborting valid rows.
3. **Idempotent Persistence:** Valid transactions are written to MongoDB using `ordered: false` bulk inserts with a unique index on `transaction_id`, automatically skipping duplicate replays.
4. **Batch ML Scoring:** Newly inserted transaction IDs are dispatched in a single batch payload to FastAPI `POST /predict/batch`.
5. **Single Round-Trip State Update:** Returned risk scores, classifications, and feature explanations are persisted via `Transaction.bulkWrite()`, and any `MEDIUM_RISK` or `HIGH_RISK` transaction automatically spawns a corresponding `Alert` document.

---

## 3. Hybrid Dual-Model Risk Calibration

Relying solely on a supervised classifier leaves payment systems vulnerable to novel attack vectors absent from historical labels. FraudLens combines two complementary models:

1. **Supervised Random Forest Classifier (`weight = 0.75`):** Trained with `class_weight="balanced"` to handle extreme class imbalance, outputting calibrated fraud probability $P_{\text{RF}} \in [0, 1]$.
2. **Unsupervised Isolation Forest (`weight = 0.25`):** Measures behavioral isolation in feature space. Raw anomaly scores are min-max normalized using training-set `p05` and `p95` bounds to produce $S_{\text{IF}} \in [0, 1]$.

$$\text{Risk Score} = \text{round}\big((0.75 \times P_{\text{RF}} + 0.25 \times S_{\text{IF}}) \times 100\big)$$

| Score Range | Classification | Alert Severity | Automated Action |
| :--- | :--- | :--- | :--- |
| `0 – 39` | `LOW_RISK` | None | Cleared; stored for baseline analytics |
| `40 – 69` | `MEDIUM_RISK` | `MEDIUM` | Queued in Alert Workbench for analyst review |
| `70 – 100` | `HIGH_RISK` | `HIGH` | Prioritized at top of Alert Workbench |

---

## 4. Resilience & Graceful Degradation

If the Python ML service experiences high latency or downtime:
- `ml.service.js` aborts the HTTP request after `ML_SERVICE_TIMEOUT_MS` (`5000ms`).
- Ingested transactions remain safely persisted in MongoDB with `prediction: "PENDING"` rather than failing the user's upload.
- Once the ML service recovers, analysts can trigger `POST /api/transactions/rescore-pending` from the dashboard to score all `PENDING` records and generate missing alerts retroactively.