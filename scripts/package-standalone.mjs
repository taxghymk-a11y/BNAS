import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUT_DIR = path.join(ROOT_DIR, 'standalone-package');
const ARCHIVE_PATH = path.join(ROOT_DIR, 'bnas-standalone-server.tar.gz');

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('Missing dist/index.html. Run "npm run build" first.');
  process.exit(1);
}

console.log('1/5 Preparing standalone-package directory...');
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'data'), { recursive: true });

console.log('2/5 Bundling server.ts -> standalone-package/server.mjs...');
await esbuild.build({
  entryPoints: [path.join(ROOT_DIR, 'server.ts')],
  outfile: path.join(OUT_DIR, 'server.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'esm',
  packages: 'external',
  sourcemap: false,
  minify: false,
  banner: {
    js: '// BNAS Private Limited Standalone Server Bundle (Node 18+)',
  },
});

console.log('3/5 Copying production frontend (dist/) and static assets...');
fs.cpSync(DIST_DIR, path.join(OUT_DIR, 'dist'), { recursive: true });

const srcImagesDir = path.join(ROOT_DIR, 'src', 'assets', 'images');
if (fs.existsSync(srcImagesDir)) {
  fs.cpSync(srcImagesDir, path.join(OUT_DIR, 'src', 'assets', 'images'), {
    recursive: true,
  });
}

// Copy existing persisted database if present so standalone deployment carries current records
const existingDb = path.join(ROOT_DIR, 'data', 'bnas-db.json');
if (fs.existsSync(existingDb)) {
  fs.copyFileSync(existingDb, path.join(OUT_DIR, 'data', 'bnas-db.json'));
} else {
  fs.writeFileSync(path.join(OUT_DIR, 'data', '.gitkeep'), '');
}

console.log('4/5 Generating standalone runtime manifests & startup scripts...');
const rootPkg = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf-8')
);

// Production-only package.json (requires only Express, dotenv, ws on the standalone host)
const standalonePkg = {
  name: 'bnas-ooh-erp-standalone',
  version: rootPkg.version && rootPkg.version !== '0.0.0' ? rootPkg.version : '1.0.0',
  private: true,
  type: 'module',
  description:
    'Standalone production server package for BNAS Private Limited OOH Inventory & Operations ERP',
  engines: {
    node: '>=18.0.0',
  },
  scripts: {
    start: 'NODE_ENV=production node server.mjs',
  },
  dependencies: {
    dotenv: rootPkg.dependencies?.dotenv || '^17.2.3',
    express: rootPkg.dependencies?.express || '^4.21.2',
    qrcode: rootPkg.dependencies?.qrcode || '^1.5.4',
    ws: rootPkg.dependencies?.ws || '^8.23.0',
  },
};

fs.writeFileSync(
  path.join(OUT_DIR, 'package.json'),
  JSON.stringify(standalonePkg, null, 2) + '\n',
  'utf-8'
);

const rootLock = path.join(ROOT_DIR, 'package-lock.json');
if (fs.existsSync(rootLock)) {
  fs.copyFileSync(rootLock, path.join(OUT_DIR, 'package-lock.json'));
}

// Standalone runtime files
const copyIfExists = (srcRel, destRel = srcRel) => {
  const srcPath = path.join(ROOT_DIR, srcRel);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(OUT_DIR, destRel));
  }
};

copyIfExists('.env.example');
copyIfExists('ecosystem.config.cjs');
copyIfExists('nginx.conf.example');
copyIfExists('DEPLOY_STANDALONE.md', 'README-STANDALONE.md');

// Standalone-specific Dockerfile (uses prebuilt dist/ + server.mjs directly)
const standaloneDockerfile = `FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DATA_DIR=/app/data

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY server.mjs ./server.mjs
COPY dist ./dist
COPY src ./src
COPY data ./data
RUN chown -R node:node /app/data
COPY .env.example ./.env.example

EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:\${PORT}/api/health || exit 1

CMD ["node", "server.mjs"]
`;
fs.writeFileSync(path.join(OUT_DIR, 'Dockerfile'), standaloneDockerfile, 'utf-8');

const standaloneCompose = `services:
  bnas-erp:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: bnas-ooh-erp
    restart: unless-stopped
    ports:
      - "\${PORT:-3000}:3000"
    environment:
      NODE_ENV: production
      PORT: "3000"
      HOST: "0.0.0.0"
      DATA_DIR: "/app/data"
      APP_URL: "\${APP_URL:-http://localhost:3000}"
      GOOGLE_MAPS_API_KEY: "\${GOOGLE_MAPS_API_KEY:-}"
      SUPER_ADMIN_ID: "\${SUPER_ADMIN_ID:-admin@bnas.in}"
      SUPER_ADMIN_PASSWORD: "\${SUPER_ADMIN_PASSWORD:-}"
    volumes:
      - ./data:/app/data
`;
fs.writeFileSync(path.join(OUT_DIR, 'docker-compose.yml'), standaloneCompose, 'utf-8');

const startSh = `#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "Created .env from .env.example — review credentials before exposing publicly."
fi

if [ ! -d node_modules ]; then
  echo "Installing production dependencies..."
  npm install --omit=dev --no-audit --no-fund
fi

export NODE_ENV=production
exec node server.mjs
`;
fs.writeFileSync(path.join(OUT_DIR, 'start-server.sh'), startSh, 'utf-8');
fs.chmodSync(path.join(OUT_DIR, 'start-server.sh'), 0o755);

const startBat = `@echo off
cd /d "%~dp0"

if not exist .env if exist .env.example (
  copy .env.example .env >nul
  echo Created .env from .env.example
)

if not exist node_modules (
  echo Installing production dependencies...
  call npm install --omit=dev --no-audit --no-fund
)

set NODE_ENV=production
node server.mjs
`;
fs.writeFileSync(path.join(OUT_DIR, 'start-server.bat'), startBat, 'utf-8');

console.log('5/5 Creating compressed archive bnas-standalone-server.tar.gz...');
if (fs.existsSync(ARCHIVE_PATH)) {
  fs.rmSync(ARCHIVE_PATH);
}
execSync(`tar -czf "${ARCHIVE_PATH}" -C "${OUT_DIR}" .`, { stdio: 'inherit' });

const stat = fs.statSync(ARCHIVE_PATH);
const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
console.log(
  `\nStandalone package ready:\n  Directory: ${OUT_DIR}\n  Archive:   ${ARCHIVE_PATH} (${sizeMb} MB)`
);
