FROM node:20-alpine
ENV NODE_ENV=production PORT=3000 DATA_DIR=/app/server/store
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY public ./public
COPY data ./data
# store dir must exist and be owned by node so the named volume inherits it
RUN mkdir -p /app/server/store && chown -R node:node /app/server/store
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server/index.js"]
