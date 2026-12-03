# Production image. Used by Railway (see railway.json and docs/deploy-railway.md) and runnable
# anywhere Docker is, including the campus mini PC.

# ---- build ----
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Only needed if better-sqlite3 has no prebuilt binary for this Node version; otherwise unused.
RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .
# PUBLIC_SCHOOL_NAME is static: baked into the bundle at build time. Railway passes service
# variables to declared build args; empty falls back to the default in src/env.ts.
ARG PUBLIC_SCHOOL_NAME
RUN npm run build && npm prune --omit=dev

# ---- run ----
FROM node:22-bookworm-slim
WORKDIR /app

ENV NODE_ENV=production \
	HOST=0.0.0.0 \
	PORT=3000 \
	DATABASE_URL=/app/data/enrollment.db \
	UPLOAD_DIR=/app/data/uploads \
	BODY_SIZE_LIMIT=2M \
	PROTOCOL_HEADER=x-forwarded-proto \
	HOST_HEADER=x-forwarded-host \
	ADDRESS_HEADER=x-real-ip

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
# Migrations run at server start from ./drizzle.
COPY --from=build /app/drizzle ./drizzle
# Console tools (`npm run staff`, `npm run db:seed`) run inside the container via `railway ssh`.
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/src/lib/server/auth/password.ts ./src/lib/server/auth/password.ts
COPY --from=build /app/src/lib/server/id.ts ./src/lib/server/id.ts

# Runs as root on purpose: Railway mounts volumes as root, so a non-root user can't write the
# SQLite file (Railway's documented fix is RAILWAY_RUN_UID=0, which amounts to the same thing).
EXPOSE 3000
# `node build` directly (not `npm start`) so SIGTERM reaches Node and SQLite is checkpointed.
CMD ["node", "build"]
