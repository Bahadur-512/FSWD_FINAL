FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS base
FROM base AS build
WORKDIR /opt/palimpsest
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm test && npm prune --omit=dev
FROM base AS runtime
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*
WORKDIR /opt/palimpsest
COPY --from=build /opt/palimpsest/node_modules node_modules
COPY --from=build /opt/palimpsest/dist dist
COPY --from=build /opt/palimpsest/public public
COPY data data
ARG REVISION=dev
ENV REVISION=$REVISION
ENV HOST=0.0.0.0
USER node
EXPOSE 3000
CMD ["node","dist/main.js"]
