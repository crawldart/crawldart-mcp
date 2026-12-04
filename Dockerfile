# Build context is this directory. That is the root of the public
# crawldart-mcp repository. The image starts the stdio server.
# Listing tools does not need APIFY_TOKEN. A scrape does.
FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production

CMD ["node", "dist/src/index.js"]
