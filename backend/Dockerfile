# syntax=docker/dockerfile:1

# --- Stage 1: Build release binary ---
FROM rust:1-slim-bookworm AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

# Cache Cargo dependencies first using a stub main.rs
COPY Cargo.toml ./
RUN mkdir -p src data \
    && echo "fn main() {}" > src/main.rs \
    && cargo build --release \
    && rm -rf src

# Copy actual backend source and embedded locations.json
COPY src ./src
COPY data/locations.json ./data/locations.json

# Build the real release binary
RUN touch src/main.rs \
    && cargo build --release \
    && strip target/release/job-pilot-backend

# --- Stage 2: Minimal non-root runtime (Hugging Face Spaces compatible) ---
FROM debian:bookworm-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m -u 1000 user

WORKDIR /app

COPY --from=builder /build/target/release/job-pilot-backend /app/job-pilot-backend

RUN mkdir -p /app/data \
    && chown -R 1000:1000 /app

USER 1000

# Hugging Face Spaces routes traffic to port 7860 by default.
# Override PORT if deploying to Render, Railway, or Fly.io.
ENV PORT=7860
ENV DATABASE_PATH=/app/data/job_pilot.db

EXPOSE 7860

CMD ["/app/job-pilot-backend"]
