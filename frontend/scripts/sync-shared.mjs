#!/usr/bin/env node
/**
 * Copia la zona de cobertura compartida al frontend.
 *
 * `shared/zona-cobertura.json` sigue siendo la fuente única. Next/Turbopack no
 * resuelve imports fuera de la raíz del proyecto, así que este script genera
 * `src/lib/zona-cobertura.json` antes de `dev` y de `build`.
 *
 * En Docker el build copia `shared/` a `/shared`, por lo que la ruta relativa
 * `/app/../shared/zona-cobertura.json` también funciona.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(frontendRoot, "..", "shared", "zona-cobertura.json");
const target = join(frontendRoot, "src", "lib", "zona-cobertura.json");

const content = await readFile(source, "utf8");
const parsed = JSON.parse(content);
if (!Array.isArray(parsed.localidades) || typeof parsed.nombre !== "string") {
  throw new Error(`Formato inválido en ${source}`);
}

await writeFile(target, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
console.log(`Zona de cobertura sincronizada: ${parsed.nombre} (${parsed.localidades.length})`);
