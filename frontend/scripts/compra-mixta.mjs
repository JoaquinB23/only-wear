import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";

// Ejecutar con la tienda local, el catálogo DEMO y el precio fijo configurados.
const api = "http://localhost:3001";
const site = "http://localhost:3002";
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const email = `valida-mixta-${randomUUID().slice(0, 8)}@onlywear.local`;
let customerToken;
let order;
let cancelled = false;

async function request(path, { method = "GET", token, body } = {}) {
  const response = await fetch(api + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: JSON.stringify(body),
  });
  assert.ok(response.ok, `${method} ${path}: HTTP ${response.status}`);
  return response.json();
}

async function session(token) {
  const context = await browser.newContext({ baseURL: site });
  context.setDefaultTimeout(30000);
  await context.addInitScript(value => localStorage.setItem("onlywear_token", value), token);
  return context.newPage();
}

try {
  const admin = await request("/auth/login", { method: "POST", body: {
    email: process.env.ADMIN_EMAIL || "admin@onlywear.local", password: process.env.ADMIN_PASSWORD,
  } });
  const prices = await request("/personalizador/precios");
  assert.equal(prices.length, 5);
  const fixed = Number(prices[0].precio);
  assert.ok(prices.every(row => Number(row.precio) === fixed));
  const products = await request("/catalog");
  const product = products.find(p => p.nombre === "Remera Vintage" && p.descripcion?.includes("demostración"));
  const size = product?.talles.find(t => t.talle === "M" && t.stock > 0);
  assert.ok(size, "Se necesita la Remera Vintage DEMO con stock M.");
  const stock = async () => (await request("/catalog/" + product.id)).talles.find(t => t.id === size.id).stock;
  customerToken = (await request("/auth/register", { method: "POST", body: {
    email, password: randomUUID(), nombre: "Validación compra mixta",
  } })).access_token;
  console.log("Cliente", email);
  const page = await session(customerToken);
  await page.goto("/catalogo/" + product.id);
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await page.getByText(/Agregado al carrito:/).first().waitFor();
  await page.goto("/personalizador");
  const displayedPrice = page.locator(".ow-customizer-price strong");
  await page.waitForFunction(() => /\d/.test(document.querySelector(".ow-customizer-price strong")?.textContent || ""));
  const initialPrice = await displayedPrice.innerText();
  await page.getByRole("button", { name: "XXL", exact: true }).click();
  await page.getByRole("button", { name: "Negro", exact: true }).click();
  assert.equal(await displayedPrice.innerText(), initialPrice);
  await page.locator("#custom-design-upload").setInputFiles({
    name: "demo.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=", "base64"),
  });
  await page.locator(".ow-customizer-add").click();
  await page.getByText(/Diseño guardado y agregado/).waitFor();
  await page.goto("/checkout");
  await page.getByLabel("Método de pago").selectOption("EFECTIVO");
  await page.getByLabel("Localidad").fill("Resistencia");
  await page.getByLabel("Teléfono de contacto").fill("362 412-3456");
  const [checkout] = await Promise.all([
    page.waitForResponse(r => r.url() === api + "/checkout" && r.request().method() === "POST"),
    page.getByRole("button", { name: "Confirmar pedido en efectivo" }).click(),
  ]);
  assert.ok(checkout.ok(), "Checkout HTTP " + checkout.status());
  order = await checkout.json();
  const expected = Number(size.precio) + fixed;
  assert.equal(Number(order.total), expected);
  assert.equal(order.items.length, 2);
  assert.equal(order.estado, "PENDIENTE");
  assert.equal(await stock(), size.stock - 1);
  const adminPage = await session(admin.access_token);
  for (const [view, path] of [[page, "/mis-pedidos"], [adminPage, "/admin/pedidos"]]) {
    await view.goto(path);
    const card = view.locator("article").filter({ hasText: order.id.slice(0, 8) });
    await card.waitFor();
    await card.getByText(/Color Negro/).waitFor();
    await card.locator("img").first().waitFor();
  }
  const detail = await request("/orders/" + order.id, { token: admin.access_token });
  const custom = detail.items.find(item => item.tipo === "PERSONALIZADO");
  assert.equal(Number(custom.precioUnitario), fixed);
  assert.equal(custom.disenioPersonalizado.color, "Negro");
  assert.equal(custom.disenioPersonalizado.talle, "XXL");
  assert.ok(custom.disenioPersonalizado.imagenUrl);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Cancelar pedido" }).click();
  await page.getByText("Pedido cancelado", { exact: true }).waitFor();
  cancelled = true;
  assert.equal(await stock(), size.stock);
  console.log(JSON.stringify({ pedido: order.id, disenio: custom.disenioPersonalizado.id, catalogo: size.precio, personalizado: fixed, total: expected, stock: [size.stock, size.stock - 1, size.stock], estado: "CANCELADO" }));
} finally {
  try {
    if (order && !cancelled && (await request("/orders/" + order.id, { token: customerToken })).estado === "PENDIENTE") {
      await request("/orders/" + order.id + "/cancel", { method: "POST", token: customerToken });
    }
  } finally { await browser.close(); }
}
