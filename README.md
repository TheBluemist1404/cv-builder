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

Set `PERSONAL_PASSWORD` to a private password and `AUTH_SECRET` to a separate random server secret in `api/.env`. The username defaults to `admin` and can be overridden with `PERSONAL_USERNAME`. Set `MONGODB_URI` there if your local database uses a different connection. Then, from `api`:

```powershell
yarn build
yarn seed
yarn start
```

In a second terminal at the project root, run `yarn dev` and open the URL printed by Vite. Sign in with your username and password. To build the production frontend, run `yarn build` from the root. Serve the resulting `dist` directory with SPA history fallback and forward `/v1` to the API.

## Integration points

- `api/src/auth.ts` defines `Authentication` and the identity contract (stable user ObjectId and manager flag). `auth.module.ts` binds the personal-password adapter, which uses the server secret and a random salt to hash the configured password with scrypt. Each CV belongs to its owner. Template administration requires a manager. The local adapter represents one personal manager account.
- `src/auth.ts` defines the frontend session contract. The sign-in form posts credentials to `POST /v1/session`. The browser stores the returned session token in session storage and sends it with protected API calls. Sessions expire after 12 hours or when the API restarts.
- `api/src/storage.ts` defines `ThumbnailStorage` for upload URLs, download URLs and deletion. `storage.module.ts` binds the local filesystem adapter. Files persist in `api/.local/thumbnails` when the API starts from `api`. Signed URLs expire after five minutes and are invalidated when the API restarts. A cluster adapter can return absolute URLs; configure browser GET/PUT access on that storage origin.
- MongoDB stores CVs in `cvs` and templates in `cv_templates`. The explicit seed command inserts six templates (including *Harvard Resume*) by stable IDs. It preserves existing documents. Technical Precision is the default for **New CV**.

## Templates

The readable Typst files and MongoDB seed payloads are in `templates`. Run `yarn templates:build` after editing template source and `yarn templates:check` to check compilation. PDF generation runs in the browser using Typst WASM. The PDF.js worker renders the pages and the first-page thumbnail.
