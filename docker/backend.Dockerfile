FROM node:20-alpine

WORKDIR /app

# Copiamos primero solo los manifiestos para aprovechar la cache de capas de Docker:
# si no cambiaste dependencias, no vuelve a correr npm install en cada build.
COPY package*.json ./
RUN npm install

COPY . .

# Prisma necesita generar el client dentro del contenedor (coincide con su arquitectura)
RUN npx prisma generate || true

EXPOSE 3001

CMD ["sh", "-c", "npx prisma generate && npm run start:dev"]
