# REVIEW.md

Project-specific review rules for automated and human PR reviewers (including HeyDeer). Keep findings concrete, with exact file paths, line numbers, reproduction steps, and minimal fixes.

## 1. Payment & Safety SDK Error Propagation (Never Swallow Errors into `200 ignored`)

- Any `@waffo/pancake-ts` (or similar third-party SDK) GraphQL query must check `response.errors[]` and missing `response.data`, and throw so webhooks return `500` for retry without writing `webhook_events`.
- Verify GraphQL query fields match the actual queried type (e.g. `Payment` vs `OnetimeOrder`). Tests must assert queried fields and verify `errors[]` behavior instead of mocking with loose `query.includes(...)`.
- Map chargeback/dispute statuses conservatively per record (never treat `accepted` as `won`); aggregate multiple disputes as `lost > open > won`.

## 2. Free-Trial vs Paid Quota Isolation & Pre-Submit Refund Closure

- SQL counting free-trial quotas on `pose_requests` must filter `user_id IS NULL` so paid traffic cannot exhaust guest site, owner, or IP allowances.
- In any charge-before-workflow pipeline, verify that exhausted or failed pre-submit states (`accepted`, `preparing`, `quoted` with `upstream_job_id IS NULL`) can always transition to `failed` and refund automatically once the Workflow is confirmed terminal.
- Retrying the same `(owner_id, request_key, input_digest)` after a signed-in 0-credit fallback to guest trial must remain idempotent (`202`), never `409 Conflict`.

## 3. Content-Safety Filters Must Never Short-Circuit on Exceptions

- Single-person / allowlist exceptions must scrub only the matched exception phrase and still run the full blocklist against the remaining text — never `return false` early on the whole prompt.
- Check verb-form coverage and include adversarial mixed-prompt tests.

## 4. Schema, Migrations, Worker Env Types & Clean CI Builds

- Every `migrations/*.sql` change must stay synchronized with its Drizzle `schema.ts` definition (columns and indexes).
- Every runtime env/secret accessed on Cloudflare Workers (`src/server.ts`, Workflows) must be declared in shared TypeScript env types so `pnpm --filter ./sites/<site> typecheck` passes without a local `.dev.vars` file.
- Do not render UI links for capabilities a provider does not implement (e.g. gate `/api/billing/receipt` on `receiptsSupported`).

## 5. Conversion Funnel, Attribution & SEO/GEO Coupling

- Checkout return paths (`RESUME_PATH`) must target real anchors/routes on the destination page.
- Payment-provider domains (including `waffo.ai` and `waffo.com`) must be listed in `packages/core/src/react/attribution.ts` `NOT_A_SOURCE`.
- Newly published guides and pricing pages must be linked in both `sitemap.xml` and `llms.txt`.
- First-load page mounts must not fire endpoints that intentionally return `401` to anonymous visitors (e.g. `GET /api/pose/quota`).
