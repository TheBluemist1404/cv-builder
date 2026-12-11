# Deploying CV Builder (Cloudflare Pages + Render + MongoDB Atlas + Cloudflare R2)

This setup deploys the frontend SPA on **Cloudflare Pages**, the NestJS API on **Render**, database state on **MongoDB Atlas**, and CV thumbnails/photos on **Cloudflare R2**.

---

## 1. MongoDB Atlas

1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with read/write access to your database (e.g. `cv_builder`).
3. Under **Network Access**, allow access from Render (`0.0.0.0/0` or Render's outbound IPs).
4. Copy the **Drivers (Node.js)** SRV connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cv_builder?retryWrites=true&w=majority`). You will set this as `MONGODB_URI`.

---

## 2. Cloudflare R2 (Thumbnails & Photos)

> Render's free tier uses an ephemeral filesystem, so configure R2 for persistent thumbnails and profile photos.

1. In the Cloudflare dashboard, open **R2 Object Storage** and create a bucket (e.g. `cv-builder-assets`).
2. Create an **R2 API Token** with **Object Read & Write** permissions scoped to that bucket. Save:
   - **Account ID** -> `S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
   - **Access Key ID** -> `S3_ACCESS_KEY_ID`
   - **Secret Access Key** -> `S3_SECRET_ACCESS_KEY`
   - **Bucket Name** -> `S3_BUCKET`
   - **Region** -> `S3_REGION=auto`
   - **Public Base URL** (optional, if using a custom domain or `r2.dev` public bucket URL) -> `S3_PUBLIC_BASE_URL`
3. In your R2 bucket **Settings -> CORS Policy**, add the following JSON so the browser can `PUT` uploads and `GET` images directly from your Cloudflare Pages origin:

```json
[
  {
    "AllowedOrigins": [
      "https://your-app.pages.dev",
      "http://127.0.0.1:5173"
    ],
    "AllowedMethods": [
      "GET",
      "PUT",
      "HEAD"
    ],
    "AllowedHeaders": [
      "Content-Type"
    ],
    "ExposeHeaders": [
      "ETag"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

Replace `https://your-app.pages.dev` with your actual Cloudflare Pages domain (and custom domain if applicable).

---

## 3. Render Web Service (`cv-builder-api`)

1. Connect this repository in [Render](https://render.com/) using **New -> Blueprint** (auto-reads [`render.yaml`](../render.yaml)) or create a **Web Service** manually with:
   - **Root Directory**: `api`
   - **Runtime**: `Node`
   - **Plan**: `Free`
   - **Build Command**: `yarn install --frozen-lockfile && yarn build`
   - **Start Command**: `yarn start`
   - **Health Check Path**: `/v1/health`
2. Set the environment variables in the Render dashboard (see [`api/.env.example`](../api/.env.example)):
   - `MONGODB_URI` (from Step 1)
   - `AUTH_SECRET` (long random secret, e.g. `openssl rand -hex 32`)
   - `SESSION_TTL_HOURS=168`
   - `HOST=0.0.0.0`
   - `CORS_ORIGINS=https://your-app.pages.dev` (comma-separated if adding a custom domain or local URL)
   - `S3_ENDPOINT`, `S3_REGION=auto`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and optionally `S3_PUBLIC_BASE_URL` / `STORAGE_SIGNING_SECRET`
3. Note your Render service URL (e.g. `https://cv-builder-api.onrender.com`).

### Seed initial CV templates & thumbnails

Once the Render service has built (or locally with `MONGODB_URI` and R2 `S3_*` env vars set in `api/.env`), run the seed command inside `api/`:

```bash
cd api
yarn build
yarn seed
```

---

## 4. Cloudflare Pages (Frontend SPA)

1. In the Cloudflare dashboard, go to **Workers & Pages -> Create -> Pages -> Connect to Git** and select this repository.
2. Configure the build settings:
   - **Framework preset**: `Vite` (or `None`)
   - **Root directory**: `/` (repository root)
   - **Build command**: `yarn build`
   - **Build output directory**: `dist`
3. Under **Settings -> Environment variables** (Production & Preview), add:
   - `VITE_API_BASE_URL=https://cv-builder-api.onrender.com` (your Render URL, no trailing slash)
4. Deploy. SPA routing (including `/my-cvs`, `/editor/$cv-id`, and `/share/$token`) is handled automatically by [`public/_redirects`](../public/_redirects).
5. Verify that `CORS_ORIGINS` on Render and `AllowedOrigins` in R2 match your deployed Cloudflare Pages URL.
