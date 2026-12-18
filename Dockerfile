# The Anceps server: Python for the loop and the API, Node for the program runner (QuickJS in WebAssembly).
FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl xz-utils ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-x64.tar.xz | tar -xJ -C /usr/local --strip-components=1 \
 && node --version

WORKDIR /app

COPY server/requirements.txt server/requirements.txt
RUN python -m venv .venv && .venv/bin/pip install --no-cache-dir -r server/requirements.txt

COPY runner/package.json runner/package.json
RUN cd runner && npm install --omit=dev --no-audit --no-fund

COPY runner runner
COPY server server
COPY specs specs

# Builds the three agents. The key is read when a run starts, never written here.
ENV ANCEPS_OM_ROOT=/app/om
RUN bash server/checks/setup_claude.sh

ENV ANCEPS_DB=/app/data/anceps.sqlite
RUN mkdir -p /app/data
WORKDIR /app/server
EXPOSE 10000
CMD ["sh", "-c", "/app/.venv/bin/uvicorn --factory anceps.api:app_from_environment --host 0.0.0.0 --port ${PORT:-10000}"]
