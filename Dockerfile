# ---- build the frontend ----
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- production dependencies for the backend ----
FROM node:22-alpine AS backend-deps
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev

# ---- runtime ----
FROM node:22-alpine
ENV NODE_ENV=production \
    SERVE_FRONTEND=true \
    UPLOAD_DIR=/data/uploads \
    PORT=5000
WORKDIR /app
COPY --from=backend-deps /app/backend/node_modules ./backend/node_modules
COPY backend/ ./backend/
COPY --from=frontend /app/frontend/dist ./frontend/dist
RUN rm -rf backend/tests backend/.env backend/uploads \
 && mkdir -p /data/uploads && chown -R node:node /data /app
USER node
VOLUME /data/uploads
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:5000/api/health || exit 1
WORKDIR /app/backend
CMD ["node", "server.js"]
