FROM node:20-alpine

RUN addgroup -S taskflow && adduser -S taskflow -G taskflow

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

RUN mkdir -p public

RUN chown -R taskflow:taskflow /app
USER taskflow

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "server.js"]
