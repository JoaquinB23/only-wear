// Localidades dentro de la zona de cobertura (RN-02 y RN-03).
// Se comparan sin tildes, sin mayúsculas y sin espacios de más. Si el cliente
// confirma que otras localidades entran en la zona (por ejemplo del Gran
// Resistencia), se agregan acá.
export const ZONA_COBERTURA = ['resistencia'];

export function normalizar(texto: string): string {
  return texto
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}