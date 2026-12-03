# Deploying to Railway

Railway is a good fit for a pilot, a demo for the Registrar, or a staging copy for the opening-day
load test. The campus mini PC ([README](../README.md#deploy-campus-mini-pc-linux)) stays the
production target. The same `Dockerfile` runs in both places.

## What's in the repo

| File            | Purpose                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------- |
| `Dockerfile`    | Two-stage Node 22 image: `npm ci` + build, then a slim runtime with production deps only    |
| `.dockerignore` | Keeps `node_modules`, `build`, `data/` (real student records) and `.env` out of the image   |
| `railway.json`  | Dockerfile builder, 1 replica, `/healthz` health check, 30 s SIGTERM drain, volume required |

## One-time setup

1. **New project → Deploy from GitHub repo**, pick this repository. Railway reads `railway.json`.
2. **Add a volume** to the service, mount path **`/app/data`**. `railway.json` sets
   `requiredMountPath`, so the deploy refuses to start without it. The SQLite database and
   uploads live there. Without a volume every redeploy would wipe all applications.
3. **Variables** (service → Variables). The image already sets sensible defaults; you only need:

   | Variable             | Value                                                                         |
   | -------------------- | ----------------------------------------------------------------------------- |
   | `PUBLIC_SCHOOL_NAME` | Optional. Baked in at build time; defaults to San Pascual Polytechnic College |
   | `INTEGRATION_TOKENS` | Optional. Leave empty unless another system calls `/api/v1`                   |

   Preset in the image (don't change unless you know why): `HOST=0.0.0.0`,
   `DATABASE_URL=/app/data/enrollment.db`, `UPLOAD_DIR=/app/data/uploads`,
   `PROTOCOL_HEADER=x-forwarded-proto`, `HOST_HEADER=x-forwarded-host`, `ADDRESS_HEADER=x-real-ip`,
   `BODY_SIZE_LIMIT=2M`. Railway injects `PORT` itself.

4. **Networking → Generate domain** (or add a custom domain). Railway terminates HTTPS; the
   forwarded-proto/host headers above let SvelteKit's form CSRF check see the real `https://` origin.

Migrations run automatically on every start (`hooks.server.ts` → `runMigrations()`). Don't use a
pre-deploy command for them: Railway doesn't mount volumes during pre-deploy.

## First run: seed data and the admin account

These must run **inside** the container so they write to the volume. `railway run` runs on your
laptop and would not touch it. Use `railway ssh`:

```bash
railway ssh
```

Then, inside the container:

```bash
npm run db:seed
```

```bash
npm run staff -- add --username admin --name "Your Name" --roles ADMIN
```

The temporary password is printed once; it must be changed at first sign-in at `/staff`.

## Things to know

- **One instance only.** SQLite is a single file on a single volume. Never scale replicas above 1.
- **Redeploys have a few seconds of downtime.** Railway can't mount one volume to two deployments,
  so the old one stops before the new one starts. Don't redeploy during an enrollment window.
- **Backups.** Railway volume backups can be scheduled from the volume's settings. For an
  off-platform copy, `railway ssh` and use `sqlite3`'s `.backup`, or add Litestream later.
- **Privacy (RA 10173).** A Railway deployment stores student personal data on Railway's servers
  outside the campus. Use seeded/demo data unless the college's DPO has approved real data there.
- **Client IPs** in the audit log come from Railway's `X-Real-IP` header.

## Local check of the image

```bash
docker build -t enrollment .
```

```bash
docker run --rm -p 3000:3000 -v enrollment-data:/app/data enrollment
```

Plain `http://localhost:3000` works for browsing, but form posts will fail the CSRF origin check
without HTTPS in front (same as `node build` locally). Use `npm run preview` for local form testing.
