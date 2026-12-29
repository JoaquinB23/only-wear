import { envolver, type Mail } from './layout';

export function armarMailArrepentimiento(codigo: string, frontendUrl: string): Mail {
  const titulo = 'Recibimos tu pedido de arrepentimiento';
  const detalle = 'Guardá este código: identifica tu solicitud. Te contactamos para coordinar la devolución.';
  const descargo = 'Si no hiciste esta solicitud, respondé este mail o escribinos por WhatsApp.';
  return {
    asunto: `${titulo} · ${codigo}`,
    texto: [titulo, `Código: ${codigo}`, detalle, descargo, 'Only Wear · Resistencia, Chaco'].join('\n\n'),
    html: envolver(
      titulo,
      `<p style="margin:0 0 8px;font-size:22px;font-weight:bold">${codigo}</p>
<p style="margin:0 0 8px">${detalle}</p>
<p style="margin:0 0 24px;color:#5c5f58;font-size:14px">${descargo}</p>`,
      { texto: 'Ir a la tienda', enlace: new URL('/', frontendUrl).href },
    ),
  };
}
