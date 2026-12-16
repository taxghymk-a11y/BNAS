# BNAS Private Limited — Standalone Server Deployment Guide

This guide explains how to deploy the **BNAS OOH Inventory & Operations ERP** on any standalone Linux/Windows/macOS server, VPS, on-premise machine, or Docker host.

---

## Option A: Deploy from the Pre-Built Standalone Package (`bnas-standalone-server.tar.gz`)

The fastest way to deploy on any server with **Node.js 18, 20, or 22+** (no build tools or TypeScript needed on the target machine):

### 1. Copy & Extract onto Your Server
```bash
mkdir -p /opt/bnas-erp
tar -xzf bnas-standalone-server.tar.gz -C /opt/bnas-erp
cd /opt/bnas-erp
```

### 2. Install Only Production Runtime Dependencies
```bash
npm install --omit=dev
```
*(Only `express`, `dotenv`, and `ws` are required — installs in seconds.)*

### 3. Configure Environment Variables
```bash
cp .env.example .env
# Edit .env with your preferred editor:
#   PORT=3000
#   DATA_DIR=./data
#   SUPER_ADMIN_ID=admin@bnas.in
#   SUPER_ADMIN_PASSWORD=your-strong-password
#   GOOGLE_MAPS_API_KEY=your-maps-key (optional)
```

### 4. Start the Standalone Server
- **Direct Start (Linux/macOS):**
  ```bash
  chmod +x start-server.sh
  ./start-server.sh
  ```
- **Direct Start (Windows):**
  Double-click `start-server.bat` or run it in Command Prompt.
- **Background Process with PM2 (Recommended for VPS/Production):**
  ```bash
  npm install -g pm2
  pm2 start ecosystem.config.cjs
  pm2 save
  pm2 startup
  ```

Verify the server is live:
```bash
curl http://127.0.0.1:3000/api/health
```

---

## Option B: Deploy with Docker / Docker Compose

From the project root (or inside `standalone-package`):
```bash
docker compose up -d --build
```
- Persists all database state in `./data/bnas-db.json` via the `./data:/app/data` volume mount.
- Exposes port `3000` with automatic health checks at `/api/health`.

---

## Option C: Rebuild the Standalone Package Anytime

From the full source workspace:
```bash
npm run package:standalone
```
This rebuilds the frontend (`dist/`), compiles the backend (`server.mjs`), assembles `./standalone-package/`, and produces `./bnas-standalone-server.tar.gz`.

---

## Reverse Proxy (Nginx + HTTPS + WebSockets)

Because real-time sync uses WebSockets at `/ws`, enable `Upgrade` and `Connection "upgrade"` headers in Nginx. See `nginx.conf.example` included in the package.

---

## Database Persistence & Backups

- All records (inventory, bookings, billing, money receipts, liabilities, bank balance reports, electricity expenses, calculation sheets, tasks) are stored in:
  `${DATA_DIR}/bnas-db.json` (defaults to `./data/bnas-db.json`).
- **Backup:** Schedule a daily copy of `data/bnas-db.json` to cloud storage or a backup drive.
- **Reset to Initial Seed Data:** Stop the server, remove or rename `data/bnas-db.json`, and restart.
