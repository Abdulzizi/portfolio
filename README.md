A personal portfolio, blog, and lightweight admin CMS, built on Next.js (App Router) with Prisma/Postgres.

## Stack

- Next.js 16 (Turbopack), React 19, TypeScript
- Prisma 7 + Postgres (via `@prisma/adapter-pg`)
- Tailwind CSS 4
- TipTap for the rich-text post/project editor
- `jose` + `bcryptjs` for the single-admin JWT auth

## Local setup

Use Node.js 24 LTS (supported range: Node 24–26).

1. Copy `.env.example` to `.env` and fill in the values (see comments in that file for how to generate `JWT_SECRET` and `ADMIN_PASSWORD_HASH`).
2. Start a Postgres database. For local dev without installing Postgres yourself, Prisma can run one for you:
   ```bash
   npx prisma dev
   ```
   It prints a `prisma+postgres://localhost:...` URL — put that in `DATABASE_URL`.
3. Apply migrations and generate the client:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
4. Seed the required `SiteSettings` row and capabilities:
   ```bash
   npx prisma db seed
   ```
5. Run the app:
   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |
| `npm test` | Run the `node --test` suite in `src/lib/*.test.mjs` |
| `npm run test:integration` | Run database checks against an isolated local `portfolio_audit_test` database specified by `TEST_DATABASE_URL` |
| `npm run test:smoke` | Start the production build on port 3100 and check routes using the same isolated database |

CI checks lint, unit/action tests, clean database migrations, seed, database integration tests, a production build, and route smoke tests on Node 24 with disposable Postgres 16. Database and smoke tests reject remote hosts and any database name other than `portfolio_audit_test`; they must never target the application's database.

Before deploying these changes to an existing database, follow [the migration rollout instructions](prisma/MIGRATIONS.md). The new baseline must be resolved as applied only after verifying the existing schema; the case-study/login-limit migration must run before the new application is deployed. Login intentionally fails closed if its shared limiter table is unavailable.

Login uses atomic Postgres counters shared across serverless instances: 5 attempts per IP, 10 for the configured admin account, and 30 globally per 15 minutes. Invalid emails do not consume the admin account bucket. Vercel's overwritten forwarding header supplies the IP; outside Vercel an untrusted forwarding header is ignored and requests share the conservative IP bucket. Sustained abuse can temporarily block legitimate login for the remaining window. To revoke all sessions after a password change or suspected compromise, change `ADMIN_SESSION_VERSION` and redeploy all instances. Logout clears the current browser cookie; version changes revoke copied tokens too. Existing tokens without the version claim require a new login.

Published URLs remain stable when titles change. Reading time is calculated on save. Projects now support public case-study content separately from private notes. Automatic post scheduling is not supported; existing scheduled posts remain hidden until explicitly published or returned to draft.

## Architecture notes

- **Public routes** are Server Components that query Prisma directly. Homepage and detail pages use ISR (`revalidate = 60`); paginated `/work` and `/blog` lists read query parameters and render dynamically. Admin actions invalidate public pages, sitemaps and social images on writes.
- **Admin** (`/admin/*`) is gated two ways: `src/proxy.ts` (this Next.js version renamed `middleware.ts` to `proxy.ts` — see `node_modules/next/dist/docs` for anything else that looks unfamiliar) redirects unauthenticated requests before any page code runs, and every server action also calls `requireAuth()` independently, per Next's own guidance not to rely on the proxy alone.
- **Auth** is a single hardcoded admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH`), no user table. Session is a JWT in an httpOnly cookie. Core verification logic lives in `src/lib/session.ts` (framework-free, so it's unit-testable); `src/lib/auth.ts` wraps it with the `next/headers`/`next/navigation` glue.
- **Content**: posts and projects store TipTap JSON in a `content` column. `src/lib/render-content.ts` uses the server-compatible TipTap renderer and sanitizes HTML before it's injected via `dangerouslySetInnerHTML`. Rendering and malicious content cases are tested in Node without a browser.
- **Fonts**: existing Latin variable fonts are bundled under `src/app/fonts` with their SIL Open Font Licenses and loaded through `next/font/local`, so builds need no Google Fonts connection.
- **CSP**: `next.config.ts` sets a Content-Security-Policy without nonces (`unsafe-inline` for script/style), because the app renders a lot of inline `style={{}}` props and uses static/ISR rendering rather than per-request dynamic rendering. Switching to a nonce-based CSP would require forcing every page dynamic — see the Next.js CSP guide in `node_modules/next/dist/docs` before changing this.

## A note on this Next.js version

This project intentionally does not track the very latest Next.js APIs 1:1 with common training-data knowledge — see `AGENTS.md` at the repo root. When something about routing, caching, or file conventions looks off, check `node_modules/next/dist/docs/` before assuming.
