#!/usr/bin/env node
/**
 * Copia de seguridad de la base, con Docker (no hace falta instalar PostgreSQL).
 *
 *   node --env-file=.env.respaldo scripts/respaldo.mjs
 *   node --env-file=.env.restaurar scripts/respaldo.mjs restaurar respaldos/<archivo>.dump
 *
 * La base se indica en RESPALDO_DATABASE_URL. `restaurar` solo acepta una base
 * vacía: nunca pisa datos. Guía: docs/presentacion/guias/respaldo.md
 */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

// Tiene que ser igual o más nueva que la versión del servidor.
const IMAGEN = process.env.RESPALDO_IMAGEN || "postgres:18-alpine";

function salir(mensaje) {
  console.error(`\n✖ ${mensaje}\n`);
  process.exit(1);
}

// La URL viaja por el entorno para que la contraseña no aparezca en la lista de procesos.
function docker(comando, stdio) {
  const args = ["run", "--rm", "-i", "--network", "host", "-e", "RESPALDO_DATABASE_URL", IMAGEN, "sh", "-c", comando];
  const proceso = spawn("docker", args, { stdio });
  const fin = new Promise((resolve, reject) => {
    proceso.on("error", () => reject(new Error("No se pudo ejecutar Docker. ¿Está abierto?")));
    proceso.on("close", (codigo) => (codigo === 0 ? resolve() : reject(new Error(`El comando terminó con error ${codigo}.`))));
  });
  return { proceso, fin };
}

if (!process.env.RESPALDO_DATABASE_URL) salir("Falta RESPALDO_DATABASE_URL.");
if (spawnSync("docker", ["version"], { stdio: "ignore" }).status !== 0) salir("No se pudo usar Docker. ¿Está abierto?");

const [accion = "crear", archivo] = process.argv.slice(2);

try {
  if (accion === "crear") {
    await mkdir("respaldos", { recursive: true });
    const destino = join("respaldos", `only-wear-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.dump`);
    const parcial = `${destino}.parcial`;
    try {
      const { proceso, fin } = docker('pg_dump --format=custom --no-owner --no-privileges "$RESPALDO_DATABASE_URL"', ["ignore", "pipe", "inherit"]);
      await Promise.all([pipeline(proceso.stdout, createWriteStream(parcial, { mode: 0o600 })), fin]);
      // Relee el archivo completo para detectar una copia cortada o dañada.
      const control = docker("pg_restore --file=/dev/null", ["pipe", "ignore", "inherit"]);
      await Promise.all([pipeline(createReadStream(parcial), control.proceso.stdin), control.fin]);
    } catch (error) {
      await rm(parcial, { force: true });
      throw error;
    }
    await rename(parcial, destino);
    console.log(`Copia lista y verificada: ${destino} (${Math.ceil((await stat(destino)).size / 1024)} KB)`);
    console.log("Tiene datos personales de clientes: guardala en un lugar privado, fuera de esta computadora.");
  } else if (accion === "restaurar" && archivo) {
    await stat(archivo).catch(() => salir(`No existe ${archivo}.`));
    const { proceso, fin } = docker(
      `n=$(psql "$RESPALDO_DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "select count(*) from pg_tables where schemaname='public'") || exit 1
       [ "$n" = 0 ] || { echo "La base de destino no está vacía ($n tablas). No se tocó nada." >&2; exit 1; }
       pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname="$RESPALDO_DATABASE_URL"`,
      ["pipe", "inherit", "inherit"],
    );
    // Si el contenedor corta antes de leer el archivo, el error que importa es el de `fin`.
    await Promise.all([pipeline(createReadStream(archivo), proceso.stdin).catch(() => {}), fin]);
    console.log("Copia restaurada.");
  } else {
    salir("Uso: respaldo.mjs [crear | restaurar <archivo>]");
  }
} catch (error) {
  salir(error.message);
}
