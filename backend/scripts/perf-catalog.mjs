#!/usr/bin/env node
/**
 * Medición repetible de HU1: el catálogo debe responder en menos de 2 s.
 *
 * Mide el endpoint que consume la pantalla de catálogo (`GET /catalog`), con
 * requests HTTP reales contra la API en ejecución. No incluye el render del
 * navegador; para eso está la medición de HU1/HU3 documentada en docs/.
 *
 * Uso:
 *   npm run perf:catalog
 *   npm run perf:catalog -- --base-url http://localhost:3001 --runs 20
 *   npm run perf:catalog -- --json
 */
const args = process.argv.slice(2);

function argValue(name, fallback) {
  const index = args.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return args[index + 1] ?? fallback;
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(
    'Uso: npm run perf:catalog [-- --base-url URL] [--runs N] [--warmup N] [--threshold-ms N] [--json]',
  );
  process.exit(0);
}

const baseUrl = argValue('base-url', process.env.API_URL ?? 'http://localhost:3001');
const runs = Number(argValue('runs', '10'));
const warmup = Number(argValue('warmup', '2'));
const thresholdMs = Number(argValue('threshold-ms', '2000'));
const asJson = args.includes('--json');

if (!Number.isInteger(runs) || runs < 1 || !Number.isInteger(warmup) || warmup < 0) {
  console.error('--runs debe ser >= 1 y --warmup >= 0.');
  process.exit(1);
}

function percentile(sorted, value) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((value / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

async function measureOnce() {
  const startedAt = performance.now();
  const response = await fetch(`${baseUrl}/catalog`, {
    headers: { accept: 'application/json' },
  });
  const body = await response.text();
  const elapsed = performance.now() - startedAt;

  if (!response.ok) {
    throw new Error(`GET /catalog respondió ${response.status}: ${body.slice(0, 200)}`);
  }

  const parsed = JSON.parse(body);
  if (!Array.isArray(parsed)) {
    throw new Error('GET /catalog no devolvió un array.');
  }

  return elapsed;
}

try {
  for (let index = 0; index < warmup; index += 1) {
    await measureOnce();
  }

  const samples = [];
  for (let index = 0; index < runs; index += 1) {
    samples.push(await measureOnce());
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const summary = {
    endpoint: `${baseUrl}/catalog`,
    runs,
    warmup,
    unit: 'ms',
    min: Number(sorted[0].toFixed(1)),
    median: Number(percentile(sorted, 50).toFixed(1)),
    p95: Number(percentile(sorted, 95).toFixed(1)),
    max: Number(sorted[sorted.length - 1].toFixed(1)),
    average: Number(average.toFixed(1)),
    thresholdMs,
    passed: percentile(sorted, 50) < thresholdMs,
    samples: samples.map((value) => Number(value.toFixed(1))),
  };

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`GET /catalog · ${runs} requests (${warmup} de warmup)`);
    console.log(`  mínimo: ${summary.min} ms`);
    console.log(`  mediana: ${summary.median} ms`);
    console.log(`  p95: ${summary.p95} ms`);
    console.log(`  máximo: ${summary.max} ms`);
    console.log(`  promedio: ${summary.average} ms`);
    console.log(
      summary.passed
        ? `  ✔ HU1 cumple: mediana < ${thresholdMs} ms`
        : `  ✖ HU1 no cumple: mediana >= ${thresholdMs} ms`,
    );
  }

  process.exitCode = summary.passed ? 0 : 1;
} catch (error) {
  console.error('No se pudo medir GET /catalog.');
  console.error(error);
  process.exitCode = 1;
}
