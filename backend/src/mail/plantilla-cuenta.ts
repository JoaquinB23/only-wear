import { envolver, escapar, type Mail, saludar } from './layout';

export type AvisoCuenta = 'verificar' | 'recuperar';

const AVISOS = {
  verificar: {
    titulo: 'Confirmá tu correo',
    detalle: 'Confirmá que este correo es tuyo para poder comprar en Only Wear. El enlace vence en 48 horas.',
    descargo: 'Si no creaste esta cuenta, ignorá este mail.',
    boton: 'Confirmar mi correo',
    ruta: '/verificar',
  },
  recuperar: {
    titulo: 'Elegí una contraseña nueva',
    detalle: 'Pediste cambiar tu contraseña de Only Wear. El enlace vence en 1 hora y sirve una sola vez.',
    descargo: 'Si no lo pediste, ignorá este mail: tu contraseña no cambia.',
    boton: 'Cambiar mi contraseña',
    ruta: '/recuperar',
  },
};

export function armarMailCuenta(
  aviso: AvisoCuenta,
  nombre: string | null,
  token: string,
  frontendUrl: string,
): Mail {
  const { titulo, detalle, descargo, boton, ruta } = AVISOS[aviso];
  const url = new URL(ruta, frontendUrl);
  // Va en el fragmento para que el token no llegue a los registros del servidor web.
  url.hash = `token=${token}`;

  return {
    asunto: `${titulo} · Only Wear`,
    texto: [saludar(nombre), detalle, `${boton}: ${url.href}`, descargo, 'Only Wear · Resistencia, Chaco'].join('\n\n'),
    html: envolver(
      titulo,
      `<p style="margin:0 0 8px">${escapar(saludar(nombre))}</p>
<p style="margin:0 0 8px">${detalle}</p>
<p style="margin:0 0 24px;color:#5c5f58;font-size:14px">${descargo}</p>`,
      { texto: boton, enlace: url.href },
    ),
  };
}
