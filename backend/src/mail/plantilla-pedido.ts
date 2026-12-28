import { EstadoPedido, MetodoPago, type Prisma, TipoEntrega } from '@prisma/client';

export const PEDIDO_MAIL_INCLUDE = {
  usuario: { select: { email: true, nombre: true } },
  items: {
    include: {
      talleProducto: { include: { producto: true } },
      disenioPersonalizado: true,
    },
  },
} satisfies Prisma.PedidoInclude;

export type PedidoMail = Prisma.PedidoGetPayload<{ include: typeof PEDIDO_MAIL_INCLUDE }>;

const pesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mensaje(pedido: PedidoMail): { titulo: string; detalle: string } | null {
  const conEnvio = pedido.tipoEntrega === TipoEntrega.ENVIO_EN_EL_DIA;

  switch (pedido.estado) {
    case EstadoPedido.PENDIENTE:
      return {
        titulo: 'Recibimos tu pedido',
        detalle:
          pedido.metodoPago === MetodoPago.EFECTIVO
            ? 'Te contactamos para coordinar el pago en efectivo y la entrega.'
            : 'Falta el pago para empezar a prepararlo. Si todavía no lo hiciste, podés pagarlo desde Mis pedidos.',
      };
    case EstadoPedido.PAGADO:
      return {
        titulo: 'Recibimos tu pago',
        detalle: 'Ya registramos el pago. Te avisamos cuando tu pedido avance.',
      };
    case EstadoPedido.EN_PRODUCCION:
      return {
        titulo: 'Tu pedido está en producción',
        detalle: 'Ya estamos preparando tu pedido. Te avisamos cuando esté listo.',
      };
    case EstadoPedido.ENVIADO:
      return conEnvio
        ? { titulo: 'Tu pedido está en camino', detalle: 'Lo llevamos a la dirección que nos indicaste.' }
        : { titulo: 'Tu pedido está listo', detalle: 'Te contactamos para coordinar el encuentro.' };
    case EstadoPedido.ENTREGADO:
      return {
        titulo: 'Entregamos tu pedido',
        detalle: '¡Gracias por tu compra! Esperamos que la disfrutes.',
      };
    default:
      return null;
  }
}

/** Arma el mail del estado actual, o null si ese estado no se avisa por mail. */
export function armarMailPedido(
  pedido: PedidoMail,
  frontendUrl: string,
): { asunto: string; html: string; texto: string } | null {
  const contenido = mensaje(pedido);
  if (!contenido) return null;

  const numero = `#${pedido.id.slice(0, 8)}`;
  const nombre = pedido.usuario.nombre?.trim();
  const saludo = nombre ? `Hola, ${nombre}:` : 'Hola:';
  const items = pedido.items.map((item) => {
    const prenda = item.talleProducto?.producto.nombre ?? 'Remera personalizada';
    const talle = item.talleProducto?.talle ?? item.disenioPersonalizado?.talle;
    const color = item.disenioPersonalizado?.color;
    return {
      nombre: [`${item.cantidad} × ${prenda}`, talle && `talle ${talle}`, color && `color ${color}`]
        .filter(Boolean)
        .join(', '),
      importe: pesos.format(item.precioUnitario.toNumber() * item.cantidad),
    };
  });
  const total = pesos.format(pedido.total.toNumber());
  const entrega = `${pedido.tipoEntrega === TipoEntrega.ENVIO_EN_EL_DIA ? 'Envío en el día' : 'Encuentro local'}${
    pedido.direccionEntrega ? `: ${pedido.direccionEntrega}` : ''
  }`;
  const enlace = new URL('/mis-pedidos', frontendUrl).href;

  const filas = items
    .map(
      (item) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e4e4e0">${escapar(item.nombre)}</td>` +
        `<td style="padding:8px 0;border-bottom:1px solid #e4e4e0;text-align:right;white-space:nowrap">${item.importe}</td></tr>`,
    )
    .join('');

  return {
    asunto: `${contenido.titulo} · ${numero}`,
    texto: [
      saludo,
      `${contenido.titulo}. ${contenido.detalle}`,
      `Pedido ${numero}`,
      ...items.map((item) => `- ${item.nombre}: ${item.importe}`),
      `Total: ${total}`,
      entrega,
      `Ver mis pedidos: ${enlace}`,
      'Only Wear · Resistencia, Chaco',
    ].join('\n\n'),
    html: `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 12px;background:#f1f1ee;color:#171916;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;border-collapse:collapse;background:#ffffff">
<tr><td style="padding:20px 28px;background:#111311;color:#a6ff3d;font-size:20px;font-weight:bold">ONLY WEAR</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${contenido.titulo}</h1>
<p style="margin:0 0 8px">${escapar(saludo)}</p>
<p style="margin:0 0 24px">${contenido.detalle}</p>
<p style="margin:0 0 4px;font-weight:bold">Pedido ${numero}</p>
<table width="100%" style="border-collapse:collapse;font-size:15px">${filas}
<tr><td style="padding:12px 0;font-weight:bold">Total</td><td style="padding:12px 0;font-weight:bold;text-align:right">${total}</td></tr></table>
<p style="margin:8px 0 24px;font-size:15px">${escapar(entrega)}</p>
<a href="${escapar(enlace)}" style="display:inline-block;padding:12px 20px;background:#a6ff3d;color:#111311;font-weight:bold;text-decoration:none">Ver mis pedidos</a>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e4e4e0;color:#5c5f58;font-size:13px">Only Wear · Resistencia, Chaco</td></tr>
</table></body></html>`,
  };
}
