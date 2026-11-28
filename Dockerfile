# syntax=docker/dockerfile:1

# Stage 1: Build the React + Vite frontend
FROM node:20-alpine AS builder

WORKDIR /build

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Production runtime with Node.js & Express
FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8000

# Install curl for container health check
RUN apk add --no-cache curl

# Copy backend dependencies & package files
COPY package*.json ./
RUN npm ci --omit=dev

# Copy built frontend assets to dist/
COPY --from=builder /build/dist ./dist

# Copy server code
COPY server/ ./server/

# Ensure data directory exists for named volume mounting
RUN mkdir -p /app/data

EXPOSE 8000

# Healthcheck testing the Express API
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=5 \
  CMD curl -f http://localhost:8000/api/health || exit 1

CMD ["node", "server/index.js"]
