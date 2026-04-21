# InvoiceAI

AI-powered GST invoice generator SaaS for Indian small businesses. Type one line in Hindi/English (e.g. "Rahul website 50000 Delhi") or upload a WhatsApp screenshot — the AI extracts the data, computes CGST/SGST/IGST, and produces GST-compliant invoices.

## Architecture

- **Frontend** (`artifacts/invoiceai/`) — React + Vite, Tailwind, Framer Motion, Recharts, wouter routing. Mounted at `/`. Pages: `/`, `/generate`, `/dashboard`, `/settings`, `/credits`, `/invoices/:id`.
- **API** (`artifacts/api-server/`) — Express 5 + Drizzle, mounted at `/api`. Routes: `health`, `profile`, `invoices` (extract-text, extract-image, CRUD, status, send), `credits` (balance, packs, purchase, transactions), `dashboard` (summary, recent, monthly).
- **Database** (`lib/db/`) — Postgres via Drizzle. Tables: `profiles` (with integrated `credits` counter), `invoices`, `credit_transactions`.
- **AI** — Anthropic via Replit AI Integrations proxy (`@workspace/integrations-anthropic-ai`), model `claude-sonnet-4-6` for both text and vision extraction.

## Conventions

- Single-user demo (no auth). All operations use `CURRENT_USER_ID = 1` via `getOrCreateProfile()` in `artifacts/api-server/src/lib/userContext.ts`.
- New users start with **3 free credits**. Each invoice generation deducts 1 credit and writes a row to `credit_transactions`.
- GST logic in `artifacts/api-server/src/lib/gst.ts`: same state → CGST+SGST split; different states → IGST. Default 18% rate. HSN auto-detected by service keyword.
- Payments are **mocked** — `POST /api/credits/purchase` simply credits the account and writes a transaction.
- API contract is the single source of truth: `lib/api-spec/openapi.yaml` → orval generates `@workspace/api-zod` (schemas) and `@workspace/api-client-react` (TanStack Query hooks).
