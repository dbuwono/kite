# Build from the root of the repository: docker build -f backend/Dockerfile .
FROM node:24-alpine AS deps
WORKDIR /kite
# npm needs every workspace the lock file names, even the ones it does not install.
COPY package.json package-lock.json ./
COPY app/package.json app/
COPY landing/package.json landing/
COPY backend/package.json backend/
COPY packages/sdk/package.json packages/sdk/
RUN npm ci --omit=dev --ignore-scripts --workspace backend --workspace packages/sdk

# The version CI tests with: the Postgres client is part of Bun.
FROM oven/bun:1.3.3-alpine
WORKDIR /kite
# All of it: npm keeps some packages under backend/node_modules.
COPY --from=deps /kite ./
COPY packages/sdk packages/sdk
COPY backend/src backend/src
WORKDIR /kite/backend
ENV HOST=0.0.0.0 PORT=8787 NODE_ENV=production
EXPOSE 8787
USER bun
HEALTHCHECK CMD wget -qO- "http://127.0.0.1:$PORT/health" || exit 1
CMD ["bun", "src/index.ts"]
