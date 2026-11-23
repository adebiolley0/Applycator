# Applycator server. Build from the repository root:
#   docker build -f server/Dockerfile -t applycator-server .
FROM node:24-alpine AS web
WORKDIR /repo
COPY shared ./shared
COPY app/package.json app/package-lock.json ./app/
RUN cd app && npm ci
COPY app ./app
RUN cd app && npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /srv
COPY shared ./shared
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force
COPY server/src ./server/src
COPY --from=web /repo/app/dist ./web
# Runs as an unprivileged user; data lives in a volume.
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
USER node
ENV DATA_DIR=/data WEB_DIR=/srv/web HOST=0.0.0.0 PORT=8787
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
WORKDIR /srv/server
CMD ["node", "src/main.ts"]
