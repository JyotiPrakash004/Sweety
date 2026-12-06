FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY schema.sql ./schema.sql
COPY src ./src

ENV NODE_ENV=production
EXPOSE 5000

CMD ["sh", "-c", "node src/dbInit.js && node src/index.js"]
