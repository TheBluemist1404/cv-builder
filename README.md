# Personal CV Builder

> **Scope & Branches (`ADR-007`)**: This repository is locked to the **Personal Edition (local-first, single-user)** for private local use. The **Community Edition** (multi-user auth, SSO, shared hosting, and ecosystem integration) has migrated to the **Fessior ecosystem** as a separate branch of development.

A standalone React/Vite frontend and NestJS/MongoDB API. The gallery, CV library, editor, autosave, Typst PDF export and thumbnail preview use the same origin. The API listens on loopback. Vite proxies `/v1` to port 3101 during development.

## Capabilities (Personal Edition)

- **Gallery & Search**: Browse 6 Typst templates (including *Harvard Resume*) with server-side keyword/tag filtering and saved templates.
- **CV Library**: Search owned CVs, create from default or any template, **Duplicate CV** server-side, export A4 PDF, manage saved templates, and clone from share links (no raw CV JSON export/import).
- **Split-Pane Editor**: 3-tab editor (**Content**, **Template**, **Style** — accent color, font family, density, font size), Slate rich-text formatting, profile photo crop/upload, editable CV description, debounced autosave, and live A4 Typst WASM preview.

## Run locally

Use Node.js 24, Yarn Classic 1.22 and a running MongoDB instance. The default database is `personal_cv_builder`. Run these commands from the project root in PowerShell:

```powershell
yarn install --frozen-lockfile
cd api
yarn install --frozen-lockfile
Copy-Item .env.example .env
```

`api/.env` sets `MONGODB_URI`, optional `PERSONAL_USER_ID` (defaults to `000000000000000000000001`), and `PORT` (`3101`). No login or password is required in local-only Personal Edition mode. Return to the project root, seed templates once, and start both the API and frontend with one command:

```powershell
cd ..
yarn seed
yarn dev
```

`yarn dev` builds and runs the NestJS API (`api`, port `3101`) alongside the Vite dev server (`web`) via `concurrently`. Individual scripts (`yarn dev:api` and `yarn dev:web`) are also available. Open the URL printed by Vite — the Gallery opens immediately without a sign-in gate. To build the production frontend, run `yarn build` from the root. Serve the resulting `dist` directory with SPA history fallback and forward `/v1` to the API.

## Integration points

- `api/src/auth.ts` and `api/src/auth.module.ts` bind `PERSONAL_IDENTITY` (configured via `PERSONAL_USER_ID`, defaulting to `000000000000000000000001`) directly in `AuthGuard` without login/session checks so local requests work immediately on loopback while preserving the controller `Identity` contract for the Fessior community branch.
- `api/src/storage.ts` defines `ThumbnailStorage` for upload URLs, download URLs and deletion. `storage.module.ts` binds the local filesystem adapter. Files persist in `api/.local/thumbnails` when the API starts from `api`. Signed URLs expire after five minutes and are invalidated when the API restarts. A cluster adapter can return absolute URLs; configure browser GET/PUT access on that storage origin.
- MongoDB stores CVs in `cvs` and templates in `cv_templates`. The explicit seed command inserts six templates (including *Harvard Resume*) by stable IDs. It preserves existing documents. Technical Precision is the default for **New CV**.

## Templates

The readable Typst files and MongoDB seed payloads are in `templates`. Run `yarn templates:build` after editing template source and `yarn templates:check` to check compilation. PDF generation runs in the browser using Typst WASM. The PDF.js worker renders the pages and the first-page thumbnail.

## Agentic Spec & Delivery Workflow

This codebase is built and verified with a spec-driven two-phase **Plan / Execute** control loop, tiered `flash`-default parallel subagent delegation across four disjoint file slices, a selective 4-stage UI pipeline (**Juice-1** design prototyping + independent **Claude UX Critic** review), and a **5-layer verification gate** (`tsc` + UI guardrails, Node unit/store tests, 42-case Typst template matrix, API/storage contract tests, and host-verified live browser E2E).

![CV Builder — Agentic System Design](./docs/cv-builder-agentic-workflow.svg)
