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
CMD ["node", "dist/main.js"]
