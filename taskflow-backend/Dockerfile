FROM node:20-alpine

# Security: run as non-root
RUN addgroup -S taskflow && adduser -S taskflow -G taskflow

WORKDIR /app

# Install deps first (layer caching)
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Create public dir for frontend
RUN mkdir -p public

RUN chown -R taskflow:taskflow /app
USER taskflow

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "server.js"]
