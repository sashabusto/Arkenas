FROM node:22-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend/python \
    PIP_NO_CACHE_DIR=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-pip ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend install --no-audit --no-fund

COPY gateway-node/package*.json ./gateway-node/
RUN npm --prefix gateway-node install --no-audit --no-fund

COPY backend/python/requirements.txt ./backend/python/
RUN pip3 install --break-system-packages -r backend/python/requirements.txt

COPY . .

RUN npm --prefix frontend run build \
    && chmod +x deploy/start.sh

EXPOSE 3001 8000

CMD ["./deploy/start.sh"]
