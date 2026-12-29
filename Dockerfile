# Stage 1: Build Unified Adaptive Web/PWA UI
FROM node:24-alpine AS ui-builder
WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@11.7.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/ui/package.json ./apps/ui/package.json
COPY apps/tauri/package.json ./apps/tauri/package.json

RUN pnpm install --frozen-lockfile --filter @areaforge/ui...

COPY apps/ui ./apps/ui
RUN pnpm --filter @areaforge/ui build

# Stage 2: Build Rust forge-server + bundled SQLite WAL
FROM rust:1-bookworm AS server-builder
WORKDIR /workspace

COPY Cargo.toml Cargo.lock ./
COPY crates ./crates

RUN cargo build --release -p forge-server

# Stage 3: Minimal Debian Runtime (~30MB + static UI)
FROM debian:bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl sqlite3 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /usr/sbin/nologin forge \
    && mkdir -p /data /app/ui \
    && chown -R forge:forge /data /app

COPY --from=server-builder /workspace/target/release/forge-server /usr/local/bin/forge-server
COPY --from=ui-builder /workspace/apps/ui/dist /app/ui

ENV FORGE_BIND=0.0.0.0:3000 \
    FORGE_DATA_DIR=/data \
    FORGE_UI_DIST=/app/ui

VOLUME ["/data"]
EXPOSE 3000
USER forge

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/forge-server"]
