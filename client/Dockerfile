FROM node:24-alpine

ARG NODE_OPTIONS
RUN npm install -g pnpm@10.33.3

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY client/package.json ./client/
COPY services/auth-service/package.json ./services/auth-service/
COPY services/main-api/package.json ./services/main-api/
COPY services/notification-service/package.json ./services/notification-service/
COPY services/blockchain-service/package.json ./services/blockchain-service/
RUN pnpm install --frozen-lockfile --filter client...

COPY client ./client
COPY shared ./shared

WORKDIR /app/client

EXPOSE 5173

CMD ["pnpm", "dev", "--host"]
