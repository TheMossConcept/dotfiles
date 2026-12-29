# ============================================
# Stage 1: Build Frontend
# ============================================
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend

# Copy frontend package files
COPY frontend/package*.json ./

# Install frontend dependencies (including dev dependencies for the build)
RUN npm ci

# Copy frontend source code
COPY frontend/ ./

# Build the static site into /app/frontend/dist
RUN npm run build

# ============================================
# Stage 2: Production Image (static file server)
# ============================================
FROM nginx:1.29-alpine

# Railway provides PORT at runtime; default to 80.
# The nginx image renders /etc/nginx/templates/*.template with env vars on start.
ENV PORT=80

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template

# Copy built frontend from builder stage
COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:${PORT}/ || exit 1
