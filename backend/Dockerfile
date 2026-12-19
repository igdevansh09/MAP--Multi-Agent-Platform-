ARG SERVICE_PATH
FROM node:22-alpine

ARG SERVICE_PATH
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY ${SERVICE_PATH}/package.json ${SERVICE_PATH}/package-lock.json /app/${SERVICE_PATH}/
WORKDIR /app/${SERVICE_PATH}
RUN npm ci --omit=dev

COPY ${SERVICE_PATH}/ ./
COPY shared/ /app/shared/

CMD ["node", "index.js"]
