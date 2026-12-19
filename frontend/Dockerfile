FROM node:22-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_SERVER_URL
ARG VITE_FIREBASE_API_KEY
ENV VITE_SERVER_URL=${VITE_SERVER_URL}
ENV VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY}
RUN npm run build

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
