import { EstadoPedido, MetodoPago, type Prisma, TipoEntrega } from '@prisma/client';
import { envolver, escapar, type Mail, saludar } from './layout';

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
): Mail | null {
  const contenido = mensaje(pedido);
  if (!contenido) return null;

  const numero = `#${pedido.id.slice(0, 8)}`;
  const saludo = saludar(pedido.usuario.nombre);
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
    html: envolver(
      contenido.titulo,
      `<p style="margin:0 0 8px">${escapar(saludo)}</p>
<p style="margin:0 0 24px">${contenido.detalle}</p>
<p style="margin:0 0 4px;font-weight:bold">Pedido ${numero}</p>
<table width="100%" style="border-collapse:collapse;font-size:15px">${filas}
<tr><td style="padding:12px 0;font-weight:bold">Total</td><td style="padding:12px 0;font-weight:bold;text-align:right">${total}</td></tr></table>
<p style="margin:8px 0 24px;font-size:15px">${escapar(entrega)}</p>`,
      { texto: 'Ver mis pedidos', enlace },
    ),
  };
}
