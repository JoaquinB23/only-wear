export interface Mail {
  asunto: string;
  html: string;
  texto: string;
}

export function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function saludar(nombre: string | null): string {
  return nombre?.trim() ? `Hola, ${nombre.trim()}:` : 'Hola:';
}

/** Marco común de los mails. `cuerpo` es HTML ya escapado. */
export function envolver(
  titulo: string,
  cuerpo: string,
  boton: { texto: string; enlace: string },
): string {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 12px;background:#f1f1ee;color:#171916;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;border-collapse:collapse;background:#ffffff">
<tr><td style="padding:20px 28px;background:#111311;color:#a6ff3d;font-size:20px;font-weight:bold">ONLY WEAR</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${titulo}</h1>
${cuerpo}
<a href="${escapar(boton.enlace)}" style="display:inline-block;padding:12px 20px;background:#a6ff3d;color:#111311;font-weight:bold;text-decoration:none">${boton.texto}</a>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e4e4e0;color:#5c5f58;font-size:13px">Only Wear · Resistencia, Chaco</td></tr>
</table></body></html>`;
}
