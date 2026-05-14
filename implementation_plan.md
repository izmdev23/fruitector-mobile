# MangoCLS Mobile App - Implementation Plan

## Phase 1: Project Foundation & Caching Strategy
**Step 1.1: Environment & Setup**
- Load API connection strings from the `.env` file (e.g., `EXPO_PUBLIC_API_URL`).
- Define globally shared types matching the backend Uniform API Response shape:
  ```typescript
  interface ApiResponse<T> {
    status: number;
    message: string;
    data: T | null;
    errorMessage: string | null;
  }
  ```
- Ensure statically typed TypeScript interfaces are mapped for all backend models (User, InventoryStock, Mango, Profit, ScanSession).

**Step 1.2: API Client & WebSocket Setup**
- Create a custom fetch wrapper or an HTTP client instance (do not use Axios version 1.14.1 or 0.30.4) configured with base URL (`/api/v1`) and request middleware/interceptors for adding the JWT `Authorization: Bearer <token>` header.
- Create a WebSocket utility to handle connections to `/api/ws/detect/ripeness` and `/api/ws/detect/health` (passing the JWT as a `?token=` query param).

**Step 1.3: In-Memory Caching Implementation (`useCache`)**
- Create a robust `useCache` React hook to handle in-memory storage of API responses.
- **Added Feature:** Implement cache expiration/TTL (Time-To-Live), optimistic UI updates, and manual cache invalidation triggers to ensure data freshness without heavy network calls.

## Phase 2: Authentication Workflow
**Step 2.1: Splash Screen**
- Integrate `expo-splash-screen` to display while checking cache or validating local auth tokens.
- On launch, if a token exists, call `/api/v1/auth/me` to verify user session; if expired, try `/api/v1/auth/refresh`.

**Step 2.2: Login & Registration**
- **Auth Screen:** Login form with email/password validation calling `/api/v1/auth/login`.
- **Sign Up Screen:** Account creation calling `/api/v1/auth/register` (requires username, email, password, first_name, last_name).
- **Forgot Password Screen:** Form to trigger a reset password flow (`/api/v1/auth/forgot-password`).
- **Added Feature:** Add biometric authentication (FaceID/TouchID via `expo-local-authentication`) to securely retrieve stored JWTs from `SecureStore`.

## Phase 3: Core Navigation & Structure
**Step 3.1: Tab Navigator Setup**
- Create the primary `BottomTabNavigator` containing: Home, Live Scan, Inventory, and About Us tabs.

**Step 3.2: About Us Tab**
- Implement static informational pages describing the application.
- **Added Feature:** Add a "Contact Support" or "Feedback" module directly inside this tab.

## Phase 4: Home Tab (Dashboard Analytics)
**Step 4.1: Data Aggregation UI**
- Build visual charts (pie/bar charts) for:
  - Ripeness Category & Quality Trend (fetch from `/api/v1/mango/count` and `/api/v1/mango/quality-trend`).

**Step 4.2: Alerts & Notifications System**
- Implement an alert feed displaying:
  - **Loss Prediction:** Display predictions from `/api/v1/mango/loss-prediction`.
  - **Low Stock Alerts:** Show stocks from `/api/v1/mango/low-stock`.

**Step 4.3: Financial & Shelf-Life Overviews**
- Build summary cards for "Shelf-Life Report" (`/api/v1/mango/shelf-life`) and "Profit Overview" (`/api/v1/profit/overview`).
- **Added Feature:** Implement "Pull-to-Refresh" functionality to revalidate cache and manually update dashboard statistics.

## Phase 5: Live Scan Tab & Session Management
**Step 5.1: Session Lifecycle UI**
- Build a UI to **Create Session** calling `/api/v1/scan-session` (POST) by prompting for `inventory_name`.
- Once created, allow user to **Enter Session** via `/api/v1/scan-session/{id}/enter` (PATCH).

**Step 5.2: Scanning Integration (WebSocket)**
- Connect to backend WebSockets (`/api/ws/detect/...`) passing the `session_id=<uuid>` query param so the backend can record frames automatically.
- Receive real-time prediction results through the socket and update local state without hammering REST endpoints.

**Step 5.3: Session Termination**
- Build an **End Session** modal `/api/v1/scan-session/{id}/end` (PATCH) presenting options:
  1. Move results to the inventory (`/api/v1/scan-session/{id}/move` - POST).
  2. Delete session (`/api/v1/scan-session/{id}` - DELETE).
- **Added Feature:** Support archiving sessions for pausing or historical reference (`/api/v1/scan-session/{id}/archive` - PATCH).

## Phase 6: Inventory & Profit Management Tab
**Step 6.1: Batch Listing**
- Fetch and display the list of mango batches via `/api/v1/inventory` (GET). Show quantity, quality, and time of scanning.

**Step 6.2: Status & Tracking Metrics**
- Display Age Tracking and expected shelf life per batch.

**Step 6.3: FIFO Visual Indicators**
- Fetch priority list from `/api/v1/inventory/fifo` (GET).
- Implement color-coded badges based on the backend's priority ranking:
  - 🔴 “PRIORITY SELL”
  - 🟡 “NEXT”
  - 🟢 “NEW STOCK”

**Step 6.4: Profit Entry (Added Feature)**
- Add a sub-screen or modal in the Inventory tab to record sold batches by calling `/api/v1/profit` (POST), providing data for the Profit Overview in the Dashboard.

---

## Recommendations
1. **API Integration & Caching:** For the `useCache` hook, ensure it extracts the `data` field from the uniform `ApiResponse` envelope. You can use an HTTP interceptor or custom fetch wrapper to unwrap this globally so React components don't have to deal with `{ status, message, data }` structures manually.
2. **WebSocket Lifecycle:** WebSockets in React Native can be tricky with background states. Be sure to aggressively close the WebSocket connection when the Live Scan tab loses focus (using React Navigation's `useFocusEffect`) to preserve battery and server resources.
3. **Session Recovery:** When the app launches, check if there are any active sessions for the user (`GET /api/v1/scan-session`). If an active session exists, prompt the user to resume it.
4. **Token Storage:** Since you are handling JWTs, use `expo-secure-store` to safely store `access_token` and `refresh_token`. The `useCache` mechanism should exclude sensitive user profile data.
5. **Component Reusability:** Create a unified base `Card` component for Home Tab widgets and Inventory list items to ensure consistency and keep the code DRY. Stick to the designated color schemes defined in `constants/themes.ts`.
6. **Unique ID Generation:** Use `uuid` (specifically v7 to align with backend models) if the frontend needs to generate IDs for optimistic UI updates before the backend confirms creation.
