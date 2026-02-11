# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN ls -d backend || (echo "BACKEND MISSING" && exit 1)
RUN rm -rf dist
# Builds both frontend (Vite) and backend (TSC)
RUN npm run build && ls -lR dist

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./
COPY --from=builder /app/package.json ./

# Expose port (Cloud Run expects 8080)
EXPOSE 8080
CMD ["sh", "-c", "ls -lR dist && npm start"]
