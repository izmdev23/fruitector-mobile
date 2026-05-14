# MangoCLS API — Implementation Plan

> **Stack:** Python 3.11+ · FastAPI · SQLAlchemy 2.0 (async) · MySQL (aiomysql) · Alembic · JWT Auth

---

## Target Project Structure

```
mangocls_api/
├── .env
├── main.py                  # FastAPI app entry point
├── app/
│   ├── __init__.py
│   ├── config.py            # Pydantic Settings (reads .env)
│   ├── database.py          # Async engine, session factory
│   ├── dependencies.py      # Shared FastAPI dependencies (get_db, get_current_user)
│   ├── response.py          # Uniform API response model
│   ├── models/
│   │   ├── __init__.py
│   │   ├── base.py          # Base model with UUID v7 PK mixin
│   │   ├── user.py
│   │   ├── inventory_stock.py
│   │   ├── mango.py
│   │   ├── profit.py
│   │   └── scan_session.py
│   ├── schemas/              # Pydantic request/response DTOs
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── inventory.py
│   │   ├── mango.py
│   │   ├── profit.py
│   │   └── scan_session.py
│   ├── routers/              # FastAPI routers (endpoints)
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── mango.py
│   │   ├── inventory.py
│   │   ├── profit.py
│   │   ├── scan_session.py
│   │   └── detection.py     # WebSocket scanning endpoints
│   └── services/             # Business logic layer
│       ├── __init__.py
│       ├── auth.py
│       ├── inventory.py
│       ├── mango.py
│       ├── profit.py
│       └── scan_session.py
├── core/                     # Existing inference code (kept)
│   ├── inference.py
│   └── utils.py
├── migrations/               # Alembic
│   └── ...
├── models/                   # YOLO .pt/.onnx weights (existing)
├── alembic.ini
├── requirements.txt
└── run.bat
```

---

## Database Models (ERD)

```mermaid
erDiagram
    USER ||--o{ INVENTORY_STOCK : owns
    USER ||--o{ PROFIT : records
    USER ||--o{ SCAN_SESSION : creates
    INVENTORY_STOCK ||--o{ MANGO : contains
    SCAN_SESSION ||--o| INVENTORY_STOCK : "moves results to"

    USER {
        uuid_v7 id PK
        string username UK
        string email UK
        string password_hash
        string first_name
        string last_name
        datetime created_at
        datetime updated_at
    }

    INVENTORY_STOCK {
        uuid_v7 id PK
        uuid_v7 user_id FK
        string name
        int quantity
        datetime date_added
        datetime created_at
        datetime updated_at
    }

    MANGO {
        uuid_v7 id PK
        uuid_v7 inventory_stock_id FK
        enum ripeness "unripe | ripe"
        enum health "healthy | defect"
        float confidence
        datetime scanned_at
        datetime created_at
    }

    PROFIT {
        uuid_v7 id PK
        uuid_v7 user_id FK
        enum mango_type "ripe | unripe"
        int quantity_sold
        decimal total_revenue
        decimal cost_of_goods_sold
        decimal profit_margin
        date date
        datetime created_at
        datetime updated_at
    }

    SCAN_SESSION {
        uuid_v7 id PK
        uuid_v7 user_id FK
        uuid_v7 inventory_stock_id FK "nullable"
        string inventory_name
        enum status "pending | active | ended | archived"
        int ripe_count
        int unripe_count
        int healthy_count
        int defect_count
        datetime started_at
        datetime ended_at
        datetime created_at
    }
```

---

## Uniform API Response

Every endpoint returns this shape:

```json
{
  "status": 200,
  "message": "success",
  "data": { ... },
  "errorMessage": null
}
```

---

## Phase 1 — Foundation & Configuration

### Step 1.1: Update Dependencies

Update `requirements.txt`:

```
fastapi
uvicorn[standard]
numpy
ultralytics
opencv-python
sqlalchemy[asyncio]
aiomysql
alembic
pydantic-settings
python-dotenv
passlib[bcrypt]
python-jose[cryptography]
uuid7
```

### Step 1.2: App Config (`app/config.py`)

- Use `pydantic_settings.BaseSettings` to load `.env` values
- Expose `DATABASE_URL`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`, etc.

### Step 1.3: Database Setup (`app/database.py`)

- Create `AsyncEngine` via `create_async_engine(settings.DATABASE_URL)`
- Create `async_sessionmaker` bound to the engine
- Provide `get_db()` async generator dependency

### Step 1.4: Base Model (`app/models/base.py`)

- Define `Base = declarative_base()`
- Create a `UUIDv7Mixin` that sets `id = Column(CHAR(36), primary_key=True, default=uuid7)` on every model
- Add `created_at` and `updated_at` timestamp columns

### Step 1.5: Uniform Response (`app/response.py`)

```python
class ApiResponse(BaseModel):
    status: int
    message: str
    data: Any = None
    errorMessage: str | None = None

def success(data=None, message="success", status=200):
    return ApiResponse(status=status, message=message, data=data)

def error(message="error", status=400, error_message=None):
    return ApiResponse(status=status, message=message, errorMessage=error_message)
```

---

## Phase 2 — Authentication

### Step 2.1: User Model (`app/models/user.py`)

Columns: `id`, `username` (unique), `email` (unique), `password_hash`, `first_name`, `last_name`, `created_at`, `updated_at`

### Step 2.2: Auth Schemas (`app/schemas/auth.py`)

- `RegisterRequest` — username, email, password, first_name, last_name
- `LoginRequest` — username, password
- `TokenResponse` — access_token, refresh_token, token_type
- `ForgotPasswordRequest` — email

### Step 2.3: Auth Service (`app/services/auth.py`)

| Method | Description |
|---|---|
| `register(dto)` | Hash password with bcrypt, create user, return tokens |
| `login(dto)` | Verify credentials, return JWT pair |
| `refresh(token)` | Validate refresh token, issue new access token |
| `forgot_password(email)` | Generate reset token (placeholder/log for now) |

### Step 2.4: Auth Router (`app/routers/auth.py`)

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/auth/register` | POST | No |
| `/api/v1/auth/login` | POST | No |
| `/api/v1/auth/refresh` | POST | No |
| `/api/v1/auth/forgot-password` | POST | No |
| `/api/v1/auth/me` | GET | Yes |

### Step 2.5: Auth Dependency (`app/dependencies.py`)

- `get_current_user` — decode JWT from `Authorization: Bearer <token>`, query user from DB, raise 401 if invalid

---

## Phase 3 — Inventory & Mango Management

### Step 3.1: Models

**InventoryStock** — `id`, `user_id` (FK→User), `name` (unique per user), `quantity`, `date_added`, `created_at`, `updated_at`

**Mango** — `id`, `inventory_stock_id` (FK→InventoryStock), `ripeness` (enum: unripe/ripe), `health` (enum: healthy/defect), `confidence`, `scanned_at`, `created_at`

### Step 3.2: Inventory Service (`app/services/inventory.py`)

| Method | Description |
|---|---|
| `create_stock(user_id, dto)` | Create inventory stock for user |
| `get_stocks(user_id)` | List all stocks for user |
| `update_stock(user_id, stock_id, dto)` | Update stock details |
| `delete_stock(user_id, stock_id)` | Soft/hard delete stock |
| `set_mango_counts(stock_id, dto)` | Bulk set ripe/unripe/healthy/defect counts |

### Step 3.3: Mango Service (`app/services/mango.py`)

Reuses inventory data via queries. All methods filter by `user_id`.

| Method | Description |
|---|---|
| `get_count(user_id)` | Count of mangoes in each category (ripe, unripe, healthy, defect) |
| `get_ripe_count(user_id)` | Total ripe mangoes |
| `get_unripe_count(user_id)` | Total unripe mangoes |
| `get_defect_count(user_id)` | Total defect mangoes |
| `get_quality_trend(user_id)` | Quality trend over time |
| `get_shelf_life(user_id)` | Shelf-life report based on mango age |
| `get_low_stock(user_id)` | Stocks below a threshold |
| `get_loss_prediction(user_id)` | Predict losses based on defect rate & shelf life |

### Step 3.4: Routers

**`app/routers/inventory.py`**

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/inventory` | GET | Yes |
| `/api/v1/inventory` | POST | Yes |
| `/api/v1/inventory/{id}` | PUT | Yes |
| `/api/v1/inventory/{id}` | DELETE | Yes |
| `/api/v1/inventory/{id}/mangoes` | PUT | Yes |

**`app/routers/mango.py`**

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/mango/count` | GET | Yes |
| `/api/v1/mango/ripe` | GET | Yes |
| `/api/v1/mango/unripe` | GET | Yes |
| `/api/v1/mango/defect` | GET | Yes |
| `/api/v1/mango/quality-trend` | GET | Yes |
| `/api/v1/mango/shelf-life` | GET | Yes |
| `/api/v1/mango/low-stock` | GET | Yes |
| `/api/v1/mango/loss-prediction` | GET | Yes |

---

## Phase 4 — Profit Management

### Step 4.1: Profit Model

Columns: `id`, `user_id` (FK→User), `mango_type` (enum), `quantity_sold`, `total_revenue`, `cost_of_goods_sold`, `profit_margin`, `date`, `created_at`, `updated_at`

### Step 4.2: Profit Service (`app/services/profit.py`)

| Method | Description |
|---|---|
| `create(user_id, dto)` | Record a profit entry |
| `get_all(user_id)` | List profit entries |
| `get_overview(user_id)` | Aggregated profit summary |
| `update(user_id, profit_id, dto)` | Update entry |
| `delete(user_id, profit_id)` | Delete entry |

### Step 4.3: Profit Router (`app/routers/profit.py`)

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/profit` | GET | Yes |
| `/api/v1/profit` | POST | Yes |
| `/api/v1/profit/overview` | GET | Yes |
| `/api/v1/profit/{id}` | PUT | Yes |
| `/api/v1/profit/{id}` | DELETE | Yes |

---

## Phase 5 — Scan Session

### Step 5.1: ScanSession Model

Columns: `id`, `user_id` (FK→User), `inventory_stock_id` (FK→InventoryStock, nullable), `inventory_name` (unique per user), `status` (enum: pending/active/ended/archived), `ripe_count`, `unripe_count`, `healthy_count`, `defect_count`, `started_at`, `ended_at`, `created_at`

### Step 5.2: Scan Session Service (`app/services/scan_session.py`)

| Method | Description |
|---|---|
| `create(user_id, inventory_name)` | Create session (status=pending), validate unique inventory_name |
| `enter(user_id, session_id)` | Set status=active, set started_at |
| `end(user_id, session_id)` | Set status=ended, set ended_at |
| `move_to_inventory(user_id, session_id)` | Create/update InventoryStock from session results, delete session |
| `archive(user_id, session_id)` | Set status=archived |
| `delete(user_id, session_id)` | Delete session (keep associated inventory if any) |
| `record_scan_result(session_id, result)` | Increment scan counters from inference |
| `get_sessions(user_id)` | List all sessions |

### Step 5.3: Scan Session Router (`app/routers/scan_session.py`)

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/scan-session` | GET | Yes |
| `/api/v1/scan-session` | POST | Yes |
| `/api/v1/scan-session/{id}/enter` | PATCH | Yes |
| `/api/v1/scan-session/{id}/end` | PATCH | Yes |
| `/api/v1/scan-session/{id}/move` | POST | Yes |
| `/api/v1/scan-session/{id}/archive` | PATCH | Yes |
| `/api/v1/scan-session/{id}` | DELETE | Yes |

---

## Phase 6 — FIFO Stock Prioritization

### Step 6.1: FIFO Logic (inside `app/services/inventory.py`)

| Method | Description |
|---|---|
| `get_fifo_priority(user_id)` | Query all stocks, rank by shelf-life proximity (oldest `date_added` + highest defect ratio first) |

### Step 6.2: FIFO Router (add to `app/routers/mango.py` or `inventory.py`)

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/inventory/fifo` | GET | Yes |

---

## Phase 7 — Detection WebSocket Integration

### Step 7.1: Refactor Existing WebSocket Endpoints

Move WebSocket endpoints from `main.py` and `start.py` into `app/routers/detection.py`.

### Step 7.2: Post-Inference Recording

After inference, record results into the active `ScanSession`:
- Call `scan_session_service.record_scan_result(session_id, prediction)` after each frame
- The session must be passed via a query parameter on the WebSocket URL: `/api/ws/detect?session_id=<uuid>`

### Step 7.3: Detection Router (`app/routers/detection.py`)

| Endpoint | Type | Auth |
|---|---|---|
| `/api/ws/detect/ripeness` | WebSocket | Token via query param |
| `/api/ws/detect/health` | WebSocket | Token via query param |

---

## Phase 8 — Database Migrations & Finalization

### Step 8.1: Alembic Setup

```bash
alembic init migrations
```

Configure `alembic.ini` to read `DATABASE_URL` from `.env`. Update `migrations/env.py` to import all models and use async engine.

### Step 8.2: Generate Initial Migration

```bash
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

### Step 8.3: Refactor `main.py`

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import auth, mango, inventory, profit, scan_session, detection

app = FastAPI(title="MangoCLS API", version="1.0.0")

app.add_middleware(CORSMiddleware, allow_origins=settings.CORS_ORIGINS, ...)

app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(mango.router, prefix="/api/v1/mango", tags=["Mango"])
app.include_router(inventory.router, prefix="/api/v1/inventory", tags=["Inventory"])
app.include_router(profit.router, prefix="/api/v1/profit", tags=["Profit"])
app.include_router(scan_session.router, prefix="/api/v1/scan-session", tags=["Scan Session"])
app.include_router(detection.router, prefix="/api/ws", tags=["Detection"])
```

### Step 8.4: Update `docker-compose.yml`

Add MySQL service alongside the API service. Mount `.env` and set `depends_on`.

### Step 8.5: Testing & Validation

- Use FastAPI's built-in `/docs` (Swagger UI) to manually test all endpoints
- Verify all responses use the uniform `ApiResponse` shape
- Test auth flow end-to-end

---

## Recommendations

### Phase 1 — Foundation

> [!TIP]
> Use `uuid_utils` (or `uuid7` package) for UUID v7 generation — it's faster than pure-Python implementations and gives time-sortable IDs which MySQL indexes efficiently.

> [!IMPORTANT]
> Add a `.env.example` file to the repo with placeholder values so collaborators know which env vars are required. **Never commit `.env` to Git.**

- Use `pydantic-settings` over raw `python-dotenv` — it gives you type validation and default values for free.
- Set `pool_pre_ping=True` on your async engine to gracefully handle MySQL connection drops.

### Phase 2 — Authentication

> [!WARNING]
> Never store plain-text passwords. Use `passlib` with the `bcrypt` scheme. Set a minimum password length (8+ chars) in your Pydantic schema.

- Use short-lived access tokens (30 min) and long-lived refresh tokens (7 days) to balance security and UX.
- For "Forgot Password" — since there's no frontend, implement it as a token-generation endpoint that logs the reset token. In production, integrate an email service (SendGrid, SES) later.
- Add rate limiting on `/login` and `/register` to prevent brute force. FastAPI has `slowapi` for this.

### Phase 3 — Inventory & Mango

- The `set_mango_counts` endpoint should accept a list of mangoes (bulk upsert) rather than creating individual records one by one. This keeps the scanning flow performant.
- For `loss-prediction` and `quality-trend`, start with simple heuristics (e.g., defect ratio over time, days since `date_added`). You can swap in ML-based predictions later without changing the API contract.
- Add pagination to `get_stocks()` — use cursor-based pagination (keyed on `created_at`) since UUID v7 is time-sortable.
- Consider adding a `low_stock_threshold` column to `InventoryStock` so each stock can have its own alert threshold rather than a global one.

### Phase 4 — Profit

- `profit_margin` should be a computed property (`(revenue - cogs) / revenue * 100`) rather than a stored column to maintain data integrity. If you keep it stored, recalculate it on every update.
- Add date-range filtering to `get_overview` (e.g., `?from=2026-01-01&to=2026-04-30`) to support dashboard analytics.
- Validate that `quantity_sold` doesn't exceed available inventory. Cross-reference with inventory stock to prevent data inconsistency.

### Phase 5 — Scan Session

> [!IMPORTANT]
> The `inventory_name` uniqueness constraint should be **per user**, not globally unique. Use a composite unique constraint on `(user_id, inventory_name)`.

- When "moving results to inventory," create the `InventoryStock` and associated `Mango` records inside a **single database transaction** so a failure doesn't leave orphaned data.
- An "archived" session is essentially read-only. Add a guard in the service to reject any mutations on archived sessions.
- Consider storing individual mango scan results (with bounding box data) in a `ScanResult` table linked to the session — this provides an audit trail for the user.

### Phase 6 — FIFO

- FIFO priority formula suggestion: `priority_score = days_since_added * 0.6 + defect_ratio * 0.4`. Return the list sorted by descending score.
- Cache the FIFO list with a short TTL (30–60 seconds) since it's a read-heavy, compute-moderate query.
- Add a `shelf_life_days` config to `InventoryStock` so the system knows when each stock is approaching its expiry.

### Phase 7 — Detection WebSocket

> [!WARNING]
> WebSocket auth cannot use the `Authorization` header in browsers. Pass the JWT as a query parameter (`?token=xxx`) and validate it on `accept()`.

- After inference, only persist to DB every N frames (e.g., every 10th frame or on class-change events) to avoid hammering the database on every WebSocket message.
- Decouple the inference pipeline from the DB write using an in-memory queue (e.g., `asyncio.Queue`) that flushes periodically.
- Keep `cv2.imshow` calls behind an `APP_DEBUG` flag — they'll crash in headless/Docker environments.

### Phase 8 — Migrations & Finalization

- Set up Alembic with `async` engine support — use `run_async` in `env.py`. See the [Alembic async recipe](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic).
- Add a global exception handler in FastAPI that catches unhandled errors and returns the uniform `ApiResponse` format with status 500.
- Enable FastAPI's `responses` parameter on each router to document error shapes in Swagger.
- Add a health-check endpoint (`GET /api/v1/health`) that pings the DB to verify connectivity — useful for Docker/K8s readiness probes.

### General

> [!TIP]
> Keep your service layer **framework-agnostic** — services receive a `db: AsyncSession` and return plain data. This makes them testable without spinning up FastAPI.

- Add `logging` throughout services instead of `print()` statements. Use Python's built-in `logging` module with structured output.
- Add `__all__` exports in each `__init__.py` to keep imports clean.
- Consider adding `httpx` to `requirements.txt` for future external API integrations (e.g., email service for forgot password).
