/**
 * Configuración de Next.js.
 *
 * Este archivo usa CommonJS (`module.exports`) a propósito: package.json no
 * declara `"type": "module"`, así que la sintaxis ESM generaba el warning de
 * Next sobre el tipo de módulo. La antigua clave `tailwindcss` no es una opción
 * válida de Next y se eliminó; Tailwind se configura por PostCSS.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  // Evita que Next infiera una raíz distinta por lockfiles ajenos al proyecto.
  outputFileTracingRoot: __dirname,
  // Las vistas previas de Vercel muestran los textos legales aunque falten datos.
  env: {
    NEXT_PUBLIC_VER_BORRADORES:
      process.env.NEXT_PUBLIC_VER_BORRADORES || (process.env.VERCEL_ENV === 'preview' ? '1' : ''),
  },
};

module.exports = nextConfig;
