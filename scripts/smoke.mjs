#!/usr/bin/env node
import { request as httpRequest } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = new URL(process.env.SMOKE_API_URL ?? "http://127.0.0.1:3001");
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS ?? 20_000);
const results = [];

function readEnvFile(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}

function summarize(body) {
  if (!body) return "";
  if (typeof body !== "object") return String(body).slice(0, 100);
  const safe = {};
  for (const key of ["id", "estado", "total", "rol", "provider", "message", "error"]) {
    if (body[key] !== undefined) safe[key] = body[key];
  }
  if (body.usuario?.rol) safe.rol = body.usuario.rol;
  if (body.items && Array.isArray(body.items)) safe.items = body.items.length;
  return JSON.stringify(safe);
}

async function request(method, path, { token, body, form } = {}) {
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(body);
  }

  const response = await fetch(new URL(path, baseUrl), {
    method,
    headers,
    body: payload,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let parsed = text;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  return { status: response.status, body: parsed, text };
}

async function requestRawPath(path) {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: baseUrl.hostname,
        port: baseUrl.port || 80,
        method: "GET",
        path,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode ?? 0, text });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("request timed out")));
    req.on("error", reject);
    req.end();
  });
}

function record(name, method, path, actor, expected, response, detail = "") {
  const accepted =
    typeof expected === "function" ? expected(response) : response.status === expected;
  const result = {
    result: accepted ? "OK" : "FALLA",
    name,
    request: `${method} ${path}`,
    actor,
    expected: typeof expected === "function" ? "según control" : expected,
    actual: response.status,
    evidence: detail || summarize(response.body),
  };
  results.push(result);
  return result;
}

function requireOk(result) {
  if (result.result !== "OK") {
    throw new Error(
      `${result.name}: esperado ${result.expected}, obtenido ${result.actual} (${result.evidence})`,
    );
  }
}

async function observed(name, method, path, actor, expected, options, detail = "") {
  try {
    const response = await request(method, path, options);
    return record(name, method, path, actor, expected, response, detail);
  } catch (error) {
    const result = {
      result: "NO VERIFICADO",
      name,
      request: `${method} ${path}`,
      actor,
      expected,
      actual: "sin respuesta",
      evidence: error instanceof Error ? error.message : String(error),
    };
    results.push(result);
    return result;
  }
}

async function callOk(name, method, path, token, body, expected = [200, 201]) {
  const result = await observed(
    name,
    method,
    path,
    token ? "autenticado" : "sin token",
    (response) => expected.includes(response.status),
    { token, body },
  );
  requireOk(result);
  const last = results.at(-1);
  return last;
}

async function createProduct(adminToken, name, stock, price = 1200, withSizes = true) {
  const body = {
    nombre: `Smoke ${name} ${Date.now()}`,
    descripcion: "Producto sintético creado por scripts/smoke.mjs",
    visible: true,
    ...(withSizes
      ? { talles: [{ talle: "S", precio: price, stock }] }
      : {}),
  };
  const response = await request("POST", "/catalog", { token: adminToken, body });
  if (response.status !== 201 || !response.body?.id) {
    throw new Error(`No se pudo crear producto de smoke: HTTP ${response.status}`);
  }
  return response.body;
}

async function createCheckout(token, talleProductoId, { metodoPago = "EFECTIVO", extra = {} } = {}) {
  return request("POST", "/checkout", {
    token,
    body: {
      items: [
        {
          tipo: "CATALOGO",
          talleProductoId,
          cantidad: 1,
          ...extra,
        },
      ],
      metodoPago,
      tipoEntrega: "ENCUENTRO_LOCAL",
      localidad: "Resistencia", telefonoContacto: "3624123456",
    },
  });
}

async function main() {
  const env = process.env.SMOKE_ENV_FILE
    ? readEnvFile(await readFile(resolve(process.env.SMOKE_ENV_FILE), "utf8"))
    : {};
  const adminEmail = process.env.ADMIN_EMAIL ?? env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD ?? env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error("Faltan ADMIN_EMAIL/ADMIN_PASSWORD en el entorno o en .env");
  }

  const health = await request("GET", "/");
  requireOk(record("API disponible", "GET", "/", "sin token", 200, health));

  const adminLogin = await request("POST", "/auth/login", {
    body: { email: adminEmail, password: adminPassword },
  });
  if (adminLogin.status !== 201 && adminLogin.status !== 200) {
    throw new Error(`No inició sesión el admin del seed: HTTP ${adminLogin.status}`);
  }
  const adminToken = adminLogin.body?.access_token;
  if (!adminToken || adminLogin.body?.usuario?.rol !== "ADMINISTRADOR") {
    throw new Error("El login de ADMIN_EMAIL no devolvió un token ADMINISTRADOR");
  }

  const run = Date.now().toString();
  const password = `Smoke-${run}-OnlyWear!`;
  async function registerClient(suffix) {
    const email = `valida-${run}${suffix}@onlywear.local`;
    const registered = await request("POST", "/auth/register", {
      body: { email, password, nombre: `Cliente smoke ${suffix}` },
    });
    if (registered.status !== 201 || !registered.body?.access_token) {
      throw new Error(`No se pudo registrar ${email}: HTTP ${registered.status}`);
    }
    const loggedIn = await request("POST", "/auth/login", {
      body: { email, password },
    });
    if (loggedIn.status !== 201 && loggedIn.status !== 200) {
      throw new Error(`No inició sesión ${email}: HTTP ${loggedIn.status}`);
    }
    return {
      email,
      token: loggedIn.body.access_token,
      id: loggedIn.body.usuario.id,
      role: loggedIn.body.usuario.rol,
    };
  }

  const clientA = await registerClient("1");
  const clientB = await registerClient("2");
  if (clientA.role !== "CLIENTE" || clientB.role !== "CLIENTE") {
    throw new Error("El registro no creó usuarios con rol CLIENTE");
  }

  const normalProduct = await createProduct(adminToken, "flujo", 100, 1200);
  const normalSize = normalProduct.talles[0];
  const concurrencyProduct = await createProduct(adminToken, "concurrencia", 1, 1500);
  const concurrencySize = concurrencyProduct.talles[0];
  const cancelProduct = await createProduct(adminToken, "cancelacion", 1, 1800);
  const cancelSize = cancelProduct.talles[0];
  const matrixProduct = await createProduct(adminToken, "matriz", 0, 0, false);

  const cashOrderResponse = await createCheckout(clientA.token, normalSize.id, {
    extra: { precio: 0, precioUnitario: 0 },
  });
  if (cashOrderResponse.status !== 201) {
    throw new Error(`No se creó pedido de efectivo para pruebas: HTTP ${cashOrderResponse.status}`);
  }
  const cashOrder = cashOrderResponse.body;

  const ownerBOrderResponse = await createCheckout(clientB.token, normalSize.id);
  if (ownerBOrderResponse.status !== 201) {
    throw new Error(`No se creó pedido CLIENTE B para pruebas: HTTP ${ownerBOrderResponse.status}`);
  }
  const ownerBOrder = ownerBOrderResponse.body;

  const paymentOrderResponse = await createCheckout(clientA.token, normalSize.id, {
    metodoPago: "MERCADO_PAGO",
  });
  if (paymentOrderResponse.status !== 201) {
    throw new Error(`No se creó pedido MP de prueba: HTTP ${paymentOrderResponse.status}`);
  }
  const paymentOrder = paymentOrderResponse.body;

  const cancellationRaceOrderResponse = await createCheckout(clientA.token, cancelSize.id);
  if (cancellationRaceOrderResponse.status !== 201) {
    throw new Error(`No se creó pedido para carrera de cancelación: HTTP ${cancellationRaceOrderResponse.status}`);
  }
  const cancellationRaceOrder = cancellationRaceOrderResponse.body;
  const matrixCancelOrderClientResponse = await createCheckout(clientA.token, normalSize.id);
  if (matrixCancelOrderClientResponse.status !== 201) {
    throw new Error(
      `No se creó pedido para la matriz de cancelación cliente: HTTP ${matrixCancelOrderClientResponse.status}`,
    );
  }
  const matrixCancelOrderAdminResponse = await createCheckout(clientA.token, normalSize.id);
  if (matrixCancelOrderAdminResponse.status !== 201) {
    throw new Error(
      `No se creó pedido para la matriz de cancelación admin: HTTP ${matrixCancelOrderAdminResponse.status}`,
    );
  }

  const designImage = new FormData();
  designImage.append(
    "file",
    new Blob(
      [
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p2sAAAAASUVORK5CYII=",
          "base64",
        ),
      ],
      { type: "image/png" },
    ),
    "design.png",
  );
  const uploadedDesignImage = await request("POST", "/uploads", {
    token: clientA.token,
    form: designImage,
  });
  if (uploadedDesignImage.status !== 201 || !uploadedDesignImage.body?.url) {
    throw new Error(
      `No se pudo subir imagen para el diseño: HTTP ${uploadedDesignImage.status}`,
    );
  }
  const designImagePath = new URL(uploadedDesignImage.body.url).pathname;

  const designResponse = await request("POST", "/disenios", {
    token: clientA.token,
    body: {
      imagenUrl: designImagePath,
      posicionX: 50,
      posicionY: 50,
      escala: 1,
      talle: "S",
    },
  });
  if (designResponse.status !== 201 || !designResponse.body?.id) {
    throw new Error(`No se pudo crear diseño de prueba: HTTP ${designResponse.status}`);
  }
  const designA = designResponse.body;

  const matrixSizePath = `/catalog/${matrixProduct.id}/talles`;
  const matrixSizeCreateBody = { talle: "S", precio: 1000, stock: 5 };
  const routes = [
    { method: "GET", route: "/auth/me", path: "/auth/me", kind: "jwt", expected: [200] },
    { method: "GET", route: "/catalog/admin", path: "/catalog/admin", kind: "admin", expected: [200] },
    { method: "GET", route: "/catalog/admin/:id", path: `/catalog/admin/${matrixProduct.id}`, kind: "admin", expected: [200] },
    { method: "POST", route: "/catalog", path: "/catalog", kind: "admin", expected: [201], body: { nombre: `Smoke matriz post ${run}`, visible: true } },
    { method: "POST", route: "/catalog/:productId/talles", path: matrixSizePath, kind: "admin", expected: [201], body: matrixSizeCreateBody, save: "matrixSize" },
    { method: "PATCH", route: "/catalog/:id/visibility", path: `/catalog/${matrixProduct.id}/visibility`, kind: "admin", expected: [200], body: { visible: true } },
    { method: "PATCH", route: "/catalog/:productId/talles/:sizeId", path: null, kind: "admin", expected: [200], body: { precio: 1000, stock: 5 }, dependsOn: "matrixSize" },
    { method: "PATCH", route: "/catalog/:id", path: `/catalog/${matrixProduct.id}`, kind: "admin", expected: [200], body: { descripcion: "Smoke actualizado" } },
    { method: "DELETE", route: "/catalog/:productId/talles/:sizeId", path: null, kind: "admin", expected: [200, 204], dependsOn: "matrixSize" },
    { method: "DELETE", route: "/catalog/:id", path: `/catalog/${matrixProduct.id}`, kind: "admin", expected: [200] },
    { method: "POST", route: "/checkout", path: "/checkout", kind: "jwt", expected: [400], body: { items: [], metodoPago: "EFECTIVO", tipoEntrega: "ENCUENTRO_LOCAL", localidad: "Resistencia", telefonoContacto: "3624123456" } },
    { method: "GET", route: "/orders", path: "/orders", kind: "admin", expected: [200] },
    { method: "GET", route: "/orders/mine", path: "/orders/mine", kind: "jwt", expected: [200] },
    { method: "GET", route: "/orders/:id", path: `/orders/${cashOrder.id}`, kind: "jwt", expected: [200] },
    { method: "PATCH", route: "/orders/:id/status", path: `/orders/${cashOrder.id}/status`, kind: "admin", expected: [400], body: { estado: "INVALIDO" } },
    {
      method: "POST",
      route: "/orders/:id/cancel",
      pathForActor: (actor) =>
        `/orders/${actor.name === "ADMINISTRADOR" ? matrixCancelOrderAdminResponse.body.id : matrixCancelOrderClientResponse.body.id}/cancel`,
      kind: "jwt",
      expectedByActor: { "CLIENTE": [200], "ADMINISTRADOR": [200] },
    },
    {
      method: "POST",
      route: "/payments/preference",
      path: "/payments/preference",
      kind: "jwt",
      expectedByActor: { "CLIENTE": [503], "ADMINISTRADOR": [404] },
      body: { pedidoId: paymentOrder.id },
    },
    { method: "GET", route: "/payments/sync", path: "/payments/sync?paymentId=smoke-no-mp", kind: "jwt", expectedByActor: { "CLIENTE": [503], "ADMINISTRADOR": [503] } },
    { method: "POST", route: "/disenios", path: "/disenios", kind: "jwt", expected: [201], body: { imagenUrl: designImagePath, posicionX: 50, posicionY: 50, escala: 1, talle: "S" } },
    { method: "GET", route: "/disenios/:id", path: `/disenios/${designA.id}`, kind: "jwt", expected: [200] },
    { method: "POST", route: "/uploads", path: "/uploads", kind: "jwt", expected: [201], upload: true },
    { method: "PATCH", route: "/personalizador/precios/:talle", path: "/personalizador/precios/S", kind: "admin", expected: [200], body: { precio: 24900 } },
  ];

  const actors = [
    { name: "sin token", token: undefined, expectedAdmin: 401, expectedJwt: 401 },
    { name: "CLIENTE", token: clientA.token, expectedAdmin: 403 },
    { name: "ADMINISTRADOR", token: adminToken },
  ];
  const saved = new Map([["designA", designA]]);

  for (const route of routes) {
    for (const actor of actors) {
      let path = route.pathForActor
        ? route.pathForActor(actor)
        : route.path;
      if (route.dependsOn === "matrixSize" && saved.has("matrixSize")) {
        const size = saved.get("matrixSize");
        path = `/catalog/${matrixProduct.id}/talles/${size.id}`;
      }

      const expected = actor.name === "sin token"
        ? 401
        : route.kind === "admin"
          ? actor.name === "CLIENTE"
            ? 403
            : route.expected
          : route.expectedByActor?.[actor.name] ?? route.expected;
      const token =
        actor.name === "sin token"
          ? undefined
          : route.ownerMismatch && actor.name === "CLIENTE"
            ? clientB.token
            : actor.token;
      let form;
      if (route.upload && actor.name !== "sin token") {
        form = new FormData();
        form.append(
          "file",
          new Blob(
            [
              Buffer.from(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p2sAAAAASUVORK5CYII=",
                "base64",
              ),
            ],
            { type: "image/png" },
          ),
          "smoke.png",
        );
      }
      const response = await request(route.method, path, {
        token,
        body: form ? undefined : route.body,
        form,
      });
      const allowed = Array.isArray(expected) ? expected : [expected];
      record(
        `Matriz ${route.method} ${route.route}`,
        route.method,
        path,
        actor.name,
        (value) => allowed.includes(value.status),
        response,
      );
      if (route.save === "matrixSize" && actor.name === "ADMINISTRADOR") {
        saved.set("matrixSize", response.body);
      }
    }
  }

  const forbiddenRead = await request("GET", `/orders/${cashOrder.id}`, { token: clientB.token });
  record("IDOR leer pedido A como B", "GET", `/orders/${cashOrder.id}`, "CLIENTE B", 403, forbiddenRead);

  const forbiddenCancel = await request("POST", `/orders/${cashOrder.id}/cancel`, { token: clientB.token });
  record("IDOR cancelar pedido A como B", "POST", `/orders/${cashOrder.id}/cancel`, "CLIENTE B", 403, forbiddenCancel);

  const forbiddenDesign = await request("GET", `/disenios/${designA.id}`, { token: clientB.token });
  record("IDOR leer diseño A como B", "GET", `/disenios/${designA.id}`, "CLIENTE B", 403, forbiddenDesign);

  const foreignImageRead = await request("GET", designImagePath, {
    token: clientB.token,
  });
  record(
    "IDOR leer imagen subida por A como B",
    "GET",
    designImagePath,
    "CLIENTE B",
    (response) => response.status === 403 || response.status === 404,
    foreignImageRead,
  );

  const foreignImageDesignResponse = await request("POST", "/disenios", {
    token: clientB.token,
    body: {
      imagenUrl: designImagePath,
      posicionX: 50,
      posicionY: 50,
      escala: 1,
      talle: "S",
    },
  });
  record(
    "IDOR usar imagen de A al crear diseño de B",
    "POST",
    "/disenios",
    "CLIENTE B",
    (response) => [400, 403, 404].includes(response.status),
    foreignImageDesignResponse,
  );
  const foreignImageDesign =
    foreignImageDesignResponse.status === 201
      ? foreignImageDesignResponse.body
      : undefined;
  if (foreignImageDesign?.id) {
    const foreignImageCheckout = await request("POST", "/checkout", {
      token: clientB.token,
      body: {
        items: [
          {
            tipo: "PERSONALIZADO",
            disenioPersonalizadoId: foreignImageDesign.id,
            cantidad: 1,
          },
        ],
        metodoPago: "EFECTIVO",
        tipoEntrega: "ENCUENTRO_LOCAL",
        localidad: "Resistencia", telefonoContacto: "3624123456",
      },
    });
    record(
      "IDOR comprar diseño de B basado en imagen de A",
      "POST",
      "/checkout",
      "CLIENTE B",
      (response) => [400, 403, 404].includes(response.status),
      foreignImageCheckout,
    );
  }

  const useForeignDesign = await request("POST", "/checkout", {
    token: clientB.token,
    body: {
      items: [{ tipo: "PERSONALIZADO", disenioPersonalizadoId: designA.id, cantidad: 1 }],
      metodoPago: "EFECTIVO",
      tipoEntrega: "ENCUENTRO_LOCAL",
      localidad: "Resistencia", telefonoContacto: "3624123456",
    },
  });
  record("IDOR usar diseño A en checkout B", "POST", "/checkout", "CLIENTE B", 404, useForeignDesign);

  const foreignPreference = await request("POST", "/payments/preference", {
    token: clientB.token,
    body: { pedidoId: paymentOrder.id },
  });
  record("IDOR crear preferencia para pedido A", "POST", "/payments/preference", "CLIENTE B", 404, foreignPreference);

  const foreignSync = await request("GET", "/payments/sync?paymentId=smoke-no-mp", {
    token: clientB.token,
  });
  record(
    "IDOR sincronizar pago asociado a pedido A",
    "GET",
    "/payments/sync?paymentId=smoke-no-mp",
    "CLIENTE B",
    404,
    foreignSync,
    "NO VERIFICADO: MP_ACCESS_TOKEN vacío; la consulta a Mercado Pago falla antes de conocer external_reference",
  );
  results.at(-1).result = "NO VERIFICADO";

  const invalidMime = new FormData();
  invalidMime.append("file", new Blob(["esto no es un PNG"], { type: "image/png" }), "falso.png");
  const invalidMimeResponse = await request("POST", "/uploads", {
    token: clientA.token,
    form: invalidMime,
  });
  record(
    "Upload MIME PNG con contenido no PNG",
    "POST",
    "/uploads",
    "CLIENTE A",
    400,
    invalidMimeResponse,
    `respuesta ${invalidMimeResponse.status}; contenido no binario de PNG`,
  );

  const oversized = new FormData();
  oversized.append(
    "file",
    new Blob([Buffer.alloc(5 * 1024 * 1024 + 1, 0x41)], { type: "image/png" }),
    "mayor-a-5mb.png",
  );
  const oversizedResponse = await request("POST", "/uploads", {
    token: clientA.token,
    form: oversized,
  });
  record(
    "Upload supera 5 MiB",
    "POST",
    "/uploads",
    "CLIENTE A",
    413,
    oversizedResponse,
  );

  const traversalPaths = [
    "/uploads/..%2fsrc/main.ts",
    "/uploads/%2e%2e/src/main.ts",
    "/uploads/..\\src\\main.ts",
  ];
  for (const path of traversalPaths) {
    try {
      const response = await requestRawPath(path);
      const leakedMarker =
        response.text.includes("NestFactory") ||
        response.text.includes("function bootstrap");
      record(
        `Traversal ${path}`,
        "GET",
        path,
        "sin token",
        (value) => value.status < 200 || value.status >= 300,
        response,
        `HTTP ${response.status}; bodyLength=${response.text.length}; leakedMarker=${leakedMarker}`,
      );
      if (leakedMarker) results.at(-1).result = "FALLA";
    } catch (error) {
      results.push({
        result: "NO VERIFICADO",
        name: `Traversal ${path}`,
        request: `GET ${path}`,
        actor: "sin token",
        expected: "4xx",
        actual: "sin respuesta",
        evidence: error instanceof Error ? error.message : String(error),
      });
    }
  }

  record(
    "Precio manipulado por cliente",
    "POST",
    "/checkout",
    "CLIENTE A",
    (response) => response.status === 201 && Number(response.body?.total) === 1200,
    { status: cashOrderResponse.status, body: cashOrder },
    `envió precio=0/precioUnitario=0; HTTP ${cashOrderResponse.status}; total servidor=${cashOrder.total}`,
  );

  const outOfZone = await request("POST", "/checkout", {
    token: clientA.token,
    body: {
      items: [{ tipo: "CATALOGO", talleProductoId: normalSize.id, cantidad: 1 }],
      metodoPago: "EFECTIVO",
      tipoEntrega: "ENCUENTRO_LOCAL",
      localidad: "Buenos Aires", telefonoContacto: "3624123456",
    },
  });
  record("Localidad fuera de zona", "POST", "/checkout", "CLIENTE A", 400, outOfZone);

  const insufficientStock = await createCheckout(clientA.token, concurrencySize.id);
  record(
    "Checkout con stock insuficiente",
    "POST",
    "/checkout",
    "CLIENTE A",
    400,
    insufficientStock,
  );

  const invalidTransitionOrderResponse = await createCheckout(clientA.token, normalSize.id);
  if (invalidTransitionOrderResponse.status !== 201) {
    throw new Error(`No se creó pedido para transición inválida: HTTP ${invalidTransitionOrderResponse.status}`);
  }
  const invalidTransitionOrder = invalidTransitionOrderResponse.body;
  const invalidTransition = await request("PATCH", `/orders/${invalidTransitionOrder.id}/status`, {
    token: adminToken,
    body: { estado: "ENVIADO" },
  });
  record(
    "Transición PENDIENTE a ENVIADO",
    "PATCH",
    `/orders/${invalidTransitionOrder.id}/status`,
    "ADMINISTRADOR",
    409,
    invalidTransition,
  );

  const concurrencyRequests = Array.from({ length: 10 }, () =>
    createCheckout(clientA.token, concurrencySize.id),
  );
  const concurrencyResponses = await Promise.all(concurrencyRequests);
  const winners = concurrencyResponses.filter((response) => response.status === 201);
  const rejected = concurrencyResponses.filter((response) => response.status === 400);
  const remainingProduct = await request("GET", `/catalog/${concurrencyProduct.id}`, {
    token: adminToken,
  });
  const remainingStock = remainingProduct.body?.talles?.[0]?.stock;
  const concurrencyPassed =
    winners.length === 1 &&
    rejected.length === 9 &&
    remainingStock === 0;
  record(
    "10 checkouts concurrentes por stock 1",
    "POST x10",
    "/checkout",
    "CLIENTE A",
    (response) => response.status === 200,
    { status: concurrencyPassed ? 200 : 500, body: {} },
    `creados=${winners.length}; rechazadosStock=${rejected.length}; stockFinal=${remainingStock}; statusIndividuales=${concurrencyResponses.map((r) => r.status).join(",")}`,
  );

  const cancellationResponses = await Promise.all(
    Array.from({ length: 5 }, () =>
      request("POST", `/orders/${cancellationRaceOrder.id}/cancel`, {
        token: clientA.token,
      }),
    ),
  );
  const cancelWinners = cancellationResponses.filter((response) => response.status === 200);
  const cancelConflicts = cancellationResponses.filter((response) => response.status === 409);
  const finalCancelOrder = await request("GET", `/orders/${cancellationRaceOrder.id}`, {
    token: clientA.token,
  });
  const finalCancelProduct = await request("GET", `/catalog/${cancelProduct.id}`, {
    token: adminToken,
  });
  const restoredStock = finalCancelProduct.body?.talles?.[0]?.stock;
  const cancelPassed =
    cancelWinners.length === 1 &&
    cancelConflicts.length === 4 &&
    finalCancelOrder.body?.estado === "CANCELADO" &&
    restoredStock === 1;
  record(
    "5 cancelaciones concurrentes del mismo pedido",
    "POST x5",
    `/orders/${cancellationRaceOrder.id}/cancel`,
    "CLIENTE A",
    (response) => response.status === 200,
    { status: cancelPassed ? 200 : 500, body: {} },
    `cancelaciones=${cancelWinners.length}; conflictos=${cancelConflicts.length}; estados=${cancellationResponses.map((r) => r.status).join(",")}; pedido=${finalCancelOrder.body?.estado}; stockRestaurado=${restoredStock}`,
  );

  for (const [estado, expectedStatus] of [
    ["PAGADO", 200],
    ["EN_PRODUCCION", 200],
    ["ENVIADO", 200],
    ["ENTREGADO", 200],
  ]) {
    const response = await request("PATCH", `/orders/${cashOrder.id}/status`, {
      token: adminToken,
      body: { estado },
    });
    record(
      `Flujo efectivo: admin -> ${estado}`,
      "PATCH",
      `/orders/${cashOrder.id}/status`,
      "ADMINISTRADOR",
      expectedStatus,
      response,
    );
  }

  const mine = await request("GET", "/orders/mine", { token: clientA.token });
  const visibleCashOrder = Array.isArray(mine.body)
    ? mine.body.find((order) => order.id === cashOrder.id)
    : undefined;
  record(
    "Cliente ve el pedido actualizado en /orders/mine",
    "GET",
    "/orders/mine",
    "CLIENTE A",
    (response) =>
      response.status === 200 &&
      visibleCashOrder?.estado === "ENTREGADO",
    { status: mine.status, body: { estado: visibleCashOrder?.estado } },
    `HTTP ${mine.status}; pedido=${visibleCashOrder?.estado ?? "no encontrado"}`,
  );

  const summary = {
    api: baseUrl.origin,
    testUsers: [clientA.email, clientB.email],
    createdIds: {
      cashOrder: cashOrder.id,
      ownerBOrder: ownerBOrder.id,
      paymentOrder: paymentOrder.id,
      design: designA.id,
      foreignImageDesign: foreignImageDesign?.id,
      concurrencyProduct: concurrencyProduct.id,
      cancellationRaceOrder: cancellationRaceOrder.id,
    },
    totals: {
      ok: results.filter((item) => item.result === "OK").length,
      failure: results.filter((item) => item.result === "FALLA").length,
      unverified: results.filter((item) => item.result === "NO VERIFICADO").length,
    },
    results,
  };
  console.log(`SMOKE_RESULT_JSON=${JSON.stringify(summary)}`);
  if (summary.totals.failure > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : String(error));
  console.log(
    `SMOKE_RESULT_JSON=${JSON.stringify({
      api: baseUrl.origin,
      stoppedEarly: true,
      error: error instanceof Error ? error.message : String(error),
      totals: {
        ok: results.filter((item) => item.result === "OK").length,
        failure: results.filter((item) => item.result === "FALLA").length,
        unverified: results.filter((item) => item.result === "NO VERIFICADO").length,
      },
      results,
    })}`,
  );
  process.exitCode = 2;
});
