/** Token de los enlaces por mail (#token=...). Lo quita de la barra de direcciones. */
export function tomarTokenDelEnlace(): string {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
  if (token) window.history.replaceState(null, "", window.location.pathname);
  return token;
}

/** Pegar otro enlace en la misma pestaña solo cambia el "#": hay que recargar para leerlo. */
export function recargarAlCambiarEnlace(): () => void {
  const reload = () => window.location.reload();
  window.addEventListener("hashchange", reload);
  return () => window.removeEventListener("hashchange", reload);
}
