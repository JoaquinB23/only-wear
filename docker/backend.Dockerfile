FROM node:22-alpine

WORKDIR /app

# Copiamos primero solo los manifiestos para aprovechar la cache de capas de Docker:
# si no cambiaste dependencias, no vuelve a correr npm install en cada build.
COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 3001

CMD ["npm", "run", "start:dev"]
