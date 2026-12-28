FROM oven/bun:1.2-alpine

WORKDIR /app
COPY package.json ./
RUN bun install
COPY . .
EXPOSE 3333
CMD ["bun", "run", "src/main.ts"]
