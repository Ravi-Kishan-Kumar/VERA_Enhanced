# VERA — Verified Experience & Review Analyzer

**VERA** replaces noisy or inflated e-commerce star ratings on **earbuds and headphones** reviews with an uncertainty-aware **calibrated experience score (1.0–5.0)**, per-aspect sentiment evidence across 10 audio dimensions, and Empirical Bayes product rankings.

Instead of trusting raw star ratings alone, VERA runs a multi-agent ONNX + XGBoost ML pipeline in an asynchronous Celery worker, pairs every score with a **90% split-conformal prediction interval**, and guards against rhetorical sarcasm with a negation-aware irony detector.

---

## Key Capabilities

- **Review Analyzer (`/`)**: Submit any earbud or headphone review (plus optional product metadata) to receive a calibrated VERA score, 90% conformal interval, star-vs-text divergence analysis, sarcasm override detection, review quality score, and per-aspect sentiment breakdown across 10 audio dimensions.
- **Uncertainty-Aware Rankings (`/products` & `/products/[asin]`)**: Ranks audio products using **Empirical Bayes shrinkage** and trust weighting so low-sample products cannot dominate via fragile averages.
- **Methodology & Agent Benchmarks (`/about`)**: Documents the full signal pipeline, per-agent evaluation metrics from Round 1 (`1,059` reviews) and Round 2 (`4,000` reviews), conformal guarantees, and model limitations.
- **System Telemetry (`/dashboard`)**: Displays live API/worker metrics, artifact status, and ML gate checks.

---

## Multi-Agent Pipeline & Evaluation Metrics

Evaluation metrics below come from Round 2 completed benchmark reports (`reports/`): **4,000 labeled reviews** across **2,705 products** (`2,422` train / `776` conformal calibration / `802` held-out test), plus **575,540** train / **24,460** validation unlabeled reviews for the domain model. *(Reference annotations are LLM-generated (`human_validated=false`), not human-validated ground truth.)*

| Stage / Agent | Method | Measured Metrics (`reports/`) |
|---|---|---|
| **Preprocessor** | URL/HTML cleaning, `langdetect`, TF-IDF anchor domain gate | *Deterministic / rule-based stage (no dataset test metric)* |
| **Experience Extractor** | Fine-tuned `DeBERTa-v3-base` regression (`ONNX FP32`) | **Test MAE `0.279`** · RMSE `0.409` · R² `0.901` · 5-fold OOF MAE `0.2852` |
| **Aspect Sentiment (ABSA)** | `AspectDetector` (LogReg) + `deberta-v3-base-absa-v1.1` (`ONNX FP32`) | **Detection Macro F1 `0.8028`** (`n = 802`) · **Sentiment Acc `79.9%`** weighted (`n = 2,218` mentions) |
| **Sarcasm Detector** | Overt irony cues + un-negated defect contradiction rules | *Rule/lexicon heuristic (verified by unit/integration tests)* |
| **Consistency Scorer** | Exact star-vs-experience divergence & squared trust weight | *Deterministic formula (`1 - \|star - experience\| / 4`)* |
| **Quality Assessor** | Weighted helpfulness, freshness, length, & verified heuristic | *Deterministic heuristic + training-mean imputation* |
| **Domain Rating Model** | TF-IDF (`50k` vocab) + Ridge Regression | **Validation R² `0.7043`** · MAE vs. stars `0.6084` (`n = 24,460`) |
| **Fusion Ensemble** | 40-feature Bootstrap XGBoost Regressor | **15-fold CV MAE `0.2628 ± 0.0071`** (vs. stars `0.4597`, `15/15` folds, `p = 3.05e-5`) · **Test MAE `0.252`**, **R² `0.924`** |
| **Conformal & EB Ranking** | Normalized split-conformal intervals + Empirical Bayes shrinkage | **Test Coverage `92.6%`** (width `1.086`, cal `90.2%`) · **Spearman ρ `0.8791`** (`426` products) |

---

## Repository Structure

```text
backend/     FastAPI HTTP API, Celery worker, SQLAlchemy/Alembic models, ONNX inference pipeline (no torch in runtime)
training/    vera_training package: data processing, labeling, fine-tuning, fusion, calibration, evaluation
notebooks/   01–08 training/evaluation notebooks (generated via notebooks/build_notebooks.py)
frontend/    Next.js 16 + React 19 + Tailwind CSS + shadcn/ui application
reports/     Completed JSON/CSV evaluation, calibration, ablation, and ranking stability reports
data/        Local datasets, labels, and model artifacts (gitignored)
docs/        Model card, deployment guide, operations runbook
```

---

## Prerequisites

| Tool | Requirement |
|---|---|
| Python | **3.11 / 3.12** |
| Node.js | **22 LTS** |
| Postgres & Redis | Supabase / Upstash or local `docker compose up -d` |

---

## Local Setup

```powershell
# 1. Create Python virtual environment and install backend dependencies
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt -r backend/requirements-lint.txt -r backend/requirements-test.txt

# 2. Configure environment variables
copy .env.example .env      # fill in DATABASE_URL, REDIS_URL, etc. (never commit .env)

# 3. Apply database migrations
cd backend
..\.venv\Scripts\python.exe -m alembic upgrade head
cd ..

# 4. Install frontend dependencies
cd frontend
npm ci
copy .env.example .env.local
```

### Verify Model Artifacts
Production inference expects the 9 artifacts in `MODEL_DIR` (default `data/models/`, auto-downloaded from `HF_MODEL_REPO` if configured):
```powershell
cd backend; ..\.venv\Scripts\python.exe -m app.ml.models.loader --check
```

### Run Locally

```powershell
# Terminal 1 — FastAPI Backend (http://localhost:8000/docs)
cd backend; ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Terminal 2 — Celery Worker (use python -m celery on Windows if script shims are blocked)
cd backend; ..\.venv\Scripts\python.exe -m celery -A app.worker.celery_app worker --loglevel=info --pool=solo

# Terminal 3 — Next.js Frontend (http://localhost:3000)
cd frontend; npm run dev
```

---

## Quality Checks

```powershell
# Backend tests, lint, formatting, and types
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check backend training
.\.venv\Scripts\python.exe -m black --check backend training
.\.venv\Scripts\python.exe -m mypy backend/app training/vera_training

# Frontend lint, typecheck, and production build
cd frontend; npm run lint; npm run typecheck; npm run build
```

---

## API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/reviews` | Submit a review for async 7-agent ML scoring → `202 {review_id, task_id}` |
| `GET` | `/api/reviews/{id}` | Retrieve full review analysis (score, interval, aspects, flags, explanation) |
| `GET` | `/api/reviews/{id}/status` | Lightweight job status polling |
| `GET` | `/api/products` | Empirical Bayes ranked product list (`sort_by`, `order`, `category`, `limit`, `offset`) |
| `GET` | `/api/products/{asin}` | Product details, EB aggregate, aspect breakdown, and paginated reviews |
| `GET` | `/api/analytics/performance` | System MAE, rating inflation index, conformal coverage, and queue stats |
| `GET` | `/api/analytics/agents` | Per-agent runtime statistics |
| `GET` | `/api/analytics/aspects` | Aggregate 10-aspect distribution and sentiment breakdown |
| `GET` | `/api/analytics/model-info` | Artifact status and gate verification summary |
| `GET` | `/health` | Service, database, and model artifact health check |
| `GET` | `/ready` | Worker/API readiness check |
