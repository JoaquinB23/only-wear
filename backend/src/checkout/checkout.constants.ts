import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Fuente única de la zona de cobertura (RN-02 y RN-03). El mismo archivo lo
// consume el frontend en shared/zona-cobertura.json. En Docker se monta en
// /shared y se apunta con ZONA_COBERTURA_FILE.
interface ZonaConfig {
  localidades: string[];
  nombre: string;
}

export function normalizar(texto: string): string {
  return texto
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function cargarZona(): ZonaConfig {
  const path =
    process.env.ZONA_COBERTURA_FILE ??
    join(process.cwd(), '..', 'shared', 'zona-cobertura.json');

  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as ZonaConfig;
    if (
      !Array.isArray(parsed.localidades) ||
      parsed.localidades.length === 0 ||
      typeof parsed.nombre !== 'string'
    ) {
      throw new Error('El archivo no tiene localidades o nombre válidos');
    }
    return parsed;
  } catch (error) {
    throw new Error(`No se pudo cargar la zona de cobertura desde ${path}`, {
      cause: error,
    });
  }
}

const zona = cargarZona();

export const ZONA_COBERTURA = zona.localidades.map((localidad) =>
  normalizar(localidad),
);
export const ZONA_NOMBRE = zona.nombre;
