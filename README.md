# Versity Stock Frontend

React + TypeScript + Tailwind CSS v4 + DaisyUI v5 frontend for the **Versity Stock API** (`inventory-backend`).

## Host Server Configuration

Configured to connect to the backend host at **`192.168.93.72:8000`**:

- `.env` / `.env.example` sets `VITE_API_HOST=http://192.168.93.72:8000`.
- `vite.config.ts` binds the dev/preview server on `0.0.0.0:5173` and proxies `/api` to `http://192.168.93.72:8000` with `changeOrigin: false` so `HttpOnly` session and CSRF cookies work seamlessly across both `http://192.168.93.72:5173` and `http://localhost:5173`.
- Production builds without a reverse proxy default to `http://192.168.93.72:8000/api/v1` (or override via `VITE_API_BASE_URL`).

## Running Locally

1. Start the backend bound to `192.168.93.72:8000` (from `../inventory-backend`):
   ```powershell
   .\myenv\Scripts\python.exe manage.py runserver 192.168.93.72:8000
   ```
2. Start the frontend (from `Inventory-frontend`):
   ```powershell
   npm run dev
   ```
   Open `http://192.168.93.72:5173` (or `http://localhost:5173`).

## Implemented Modules

- **Authentication & Security**: Session + rotated CSRF (`X-CSRFToken`), TOTP MFA enrollment (QR code + confirmation), session challenge, 10 one-use recovery tokens, password reset, and live host health indicator.
- **Executive Dashboard**: Inventory net valuation, YTD P&L, AR/AP aging mix, control reconciliation badge, low-stock watchlist, and pending document queue.
- **Commercial & Document Workbench**: Full 4-stage lifecycle (`DRAFT` -> `SUBMITTED` -> `APPROVED` -> `POSTED`) with `If-Match` version concurrency, `Idempotency-Key`, PDF downloads, and ClamAV-scanned attachments across all 17 document kinds (Sales, Purchasing, Returns, Credits, Stock Operations).
- **Inventory & Catalog**: Live stock balances, low-stock & expiry schedules, sales-order stock reservations, products, units, unit conversions, barcodes, price lists, and trading parties.
- **Accounting, Tax & Governance**: Payments & allocations, bounced-payment reversals, Chart of Accounts, Journals, Bank Reconciliation, 2026 Nigeria VAT defaults & rule approval, Fiscal Period/Year closing, Opening Balance dry-run/commit imports, 21 interactive reports + async CSV/PDF/Evidence ZIP exports, Audit Trail, and Organization RBAC.
