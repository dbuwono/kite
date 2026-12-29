# Build from the root of the repository: docker build -f landing/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /kite
# npm needs every workspace the lock file names, even the ones it does not install.
COPY package.json package-lock.json ./
COPY app/package.json app/
COPY landing/package.json landing/
COPY backend/package.json backend/
COPY packages/sdk/package.json packages/sdk/
RUN npm ci --ignore-scripts --workspace landing
COPY landing landing
RUN npm run build --workspace landing

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY --from=build /kite/landing/out /usr/share/nginx/html
COPY landing/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
