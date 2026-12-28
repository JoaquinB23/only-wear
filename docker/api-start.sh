#!/bin/sh
# Aplica las migraciones y arranca la API. La red privada o la base de Railway
# pueden tardar en responder, así que se reintenta antes de dar el arranque por fallido.
intento=1
until node_modules/.bin/prisma migrate deploy; do
  if [ "$intento" -ge 10 ]; then
    echo "No se pudieron aplicar las migraciones después de $intento intentos."
    exit 1
  fi
  echo "Intento $intento fallido. Reintentando en 5 segundos..."
  intento=$((intento + 1))
  sleep 5
done
exec node dist/main.js
