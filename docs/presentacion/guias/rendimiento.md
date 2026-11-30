# Medición de rendimiento (HU1 y HU3)

**Fecha de la medición:** 11 de noviembre de 2026.
**Entorno:** Windows, Node.js 24.16.0, navegador Chromium embebido de OpenCode, backend NestJS en `http://localhost:3001` y frontend Next.js en modo desarrollo (`next dev --turbopack`) en `http://localhost:3002`. PostgreSQL 16 en Docker (`localhost:5433`). Sin limitación de red ni de CPU.

Estos números sirven como referencia del entorno de desarrollo. No reemplazan una medición de producción con red real, caché de CDN y dispositivos de gama baja.

## HU1 · El catálogo carga en menos de 2 segundos

### Medición de la API

El script `backend/scripts/perf-catalog.mjs` hace requests HTTP reales a `GET /catalog` y reporta mínimo, mediana, p95, máximo y promedio.

```powershell
Set-Location backend
npm run perf:catalog -- --runs 20 --warmup 3
```

Resultado real del 11/11/2026:

| Métrica | Tiempo |
| --- | ---: |
| Mínimo | 2,8 ms |
| **Mediana** | **4,2 ms** |
| p95 | 18,7 ms |
| Máximo | 21,3 ms |
| Promedio | 6,2 ms |

**Cumple:** mediana de 4,2 ms, muy por debajo del límite de 2000 ms.

### Medición de la pantalla completa en el navegador

Se navegó tres veces a `/catalogo` con el servidor ya compilado y se leyó `PerformanceNavigationTiming`:

| Corrida | `loadEventEnd` | Duración del request `/catalog` |
| --- | ---: | ---: |
| 1 | 401 ms | 123 ms |
| 2 | 323 ms | 31 ms |
| 3 | 354 ms | 32 ms |

La primera visita en frío (compilación de la ruta en Turbopack) tardó 1278 ms y el request inicial al catálogo 240 ms. Incluso ese caso quedó por debajo de 2 s.

**Cumple:** la pantalla completa carga entre 323 y 401 ms en caliente, y 1278 ms en la primera compilación de desarrollo.

## HU3 · La superposición del diseño se actualiza en menos de 1 segundo

Se midió en `/personalizador`, con una imagen real subida al mockup. La medición se hace en el navegador para incluir el trabajo de FileReader, el `setState` de React y la mutación del DOM.

### Aparición de la superposición al elegir una imagen

Se instaló un listener de `change` en el input de archivo y un `MutationObserver` sobre el DOM. El tiempo se cuenta desde que el navegador dispara `change` hasta que el `<img>` del diseño tiene la nueva `src`.

| Corrida | Tiempo |
| --- | ---: |
| 1 (PNG de 845 KB) | 20,9 ms |
| 2 (PNG de 747 KB) | 21,3 ms |

Una medición previa que incluía la transferencia del archivo desde el navegador embebido al servidor dio 934 ms; también quedó por debajo de 1 s, pero incluye el RPC de la herramienta y no solo la app.

### Actualización de la superposición al cambiar la escala

Se midió desde el click en “Agrandar diseño” hasta que cambió el `transform` de `.ow-print-artwork`, esperando el siguiente frame:

| Click | Escala resultante | Tiempo |
| --- | --- | ---: |
| 1 | 110 % | 6,6 ms |
| 2 | 120 % | 9,9 ms |
| 3 | 130 % | 7,4 ms |
| 4 | 140 % | 9,6 ms |

**Cumple:** la superposición aparece en ~21 ms y cada cambio de escala se refleja en 6,6–9,9 ms, muy por debajo de 1 s.

### Cómo repetir la medición de HU3

1. Abrir `/personalizador` con el frontend y el backend en ejecución.
2. Subir una imagen PNG/JPEG/WebP.
3. En la consola del navegador, ejecutar este bloque y luego cambiar la escala con los botones:

```js
new Promise(async (resolve) => {
  const btn = [...document.querySelectorAll("button")]
    .find((b) => b.getAttribute("aria-label") === "Agrandar diseño");
  const art = document.querySelector(".ow-print-artwork");
  const results = [];

  const waitForChange = (before) => new Promise((done) => {
    const start = performance.now();
    const tick = () => {
      if (art.style.transform !== before) {
        return done(performance.now() - start);
      }
      if (performance.now() - start > 2000) return done(null);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  for (let i = 0; i < 4 && !btn.disabled; i += 1) {
    const before = art.style.transform;
    btn.click();
    results.push(await waitForChange(before));
  }
  resolve(results);
});
```

Para la aparición de la superposición, repetir la subida con un `MutationObserver` sobre el contenedor de la vista previa y tomar el tiempo desde el evento `change` hasta la mutación del `<img>`.

## Limitaciones

- Son mediciones de desarrollo en localhost; no incluyen latencia de red real ni la CDN.
- La primera compilación de Turbopack es más lenta que una visita posterior y no representa el tiempo de un usuario final.
- HU3 se midió con imágenes de 747–845 KB. Con archivos cercanos al límite de 5 MB, el tiempo de lectura y decodificación puede crecer.
- Para una medición de aceptación conviene repetir HU1 y HU3 contra el build de producción y con throttling de red.
