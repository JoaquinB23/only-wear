# Imagen de la API para Railway. Está en la raíz porque ahí la detecta sin railway.toml.
FROM node:22-alpine AS build
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --include=dev
COPY backend/src ./src
COPY backend/prisma ./prisma
COPY backend/prisma.config.ts backend/tsconfig*.json backend/nest-cli.json ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY shared/zona-cobertura.json /shared/zona-cobertura.json
RUN mkdir -p uploads && chown node:node uploads
USER node
# Las migraciones corren acá para no depender del paso previo de Railway.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
