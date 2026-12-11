export const shirtTones = [
  { id: "chalk", label: "Tiza", color: "#f3f1e9" },
  { id: "ash", label: "Gris humo", color: "#8a8c88" },
  { id: "black", label: "Negro", color: "#252725" },
] as const;

export type ShirtTone = (typeof shirtTones)[number]["id"];


export function getShirtTone(tone: ShirtTone) {
  return shirtTones.find((option) => option.id === tone) ?? shirtTones[0];
}

function createShirtSvg(tone: ShirtTone): string {
  const color = getShirtTone(tone).color;
  const isDark = tone === "black";
  const shadow = isDark ? "#151715" : tone === "ash" ? "#666a67" : "#d4d1c8";
  const highlight = isDark ? "#424641" : tone === "ash" ? "#b7b9b4" : "#ffffff";
  // Frente de la misma prenda en los tres tonos, también usado para la miniatura del carrito.
  const outline = "M224 92 Q253 102 300 102 Q347 102 376 92 L447 119 Q460 124 467 135 L551 237 Q553 241 549 245 L483 294 L445 249 Q438 328 443 423 L449 566 Q449 578 438 580 Q302 596 162 580 Q151 579 151 567 L157 423 Q162 331 155 249 L117 294 L51 245 Q47 241 49 237 L133 135 Q140 124 153 119 Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="650" viewBox="0 0 600 650">
    <defs>
      <linearGradient id="fabric">
        <stop stop-color="${shadow}"/><stop offset=".18" stop-color="${color}"/>
        <stop offset=".43" stop-color="${highlight}"/><stop offset=".72" stop-color="${color}"/>
        <stop offset="1" stop-color="${shadow}"/>
      </linearGradient>
      <radialGradient id="ground"><stop stop-color="#faf9f5"/><stop offset="1" stop-color="#dad8d2"/></radialGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>
      <clipPath id="body"><path d="${outline}"/></clipPath>
    </defs>
    <rect width="600" height="650" fill="url(#ground)"/>
    <path d="${outline}" transform="translate(2 7)" fill="#282823" opacity=".22" filter="url(#blur)"/>
    <path d="${outline}" fill="url(#fabric)" stroke="${shadow}" stroke-width="1.5"/>
    <g clip-path="url(#body)">
      <g fill="${shadow}" opacity=".38">
        <path d="M147 128 Q167 191 155 249 Q178 271 175 308 Q186 251 165 213Z"/>
        <path d="M451 131 Q426 196 445 249 L423 318 Q431 261 417 246Z"/>
        <path d="M151 565 Q166 540 170 454 Q178 524 167 572Z"/>
        <path d="M444 560 Q421 534 421 461 Q415 535 431 572Z"/>
      </g>
      <path d="M50 231l74 54m352 0 74-54M152 568q148 18 297 0" fill="none" stroke="${shadow}" stroke-width="3" opacity=".65"/>
      <path d="M50 228l76 54m349 0 74-54M152 565q148 18 297 0" fill="none" stroke="${highlight}" stroke-dasharray="2 2" opacity=".7"/>
    </g>
    <path d="M224 92q76 20 152 0c-4 37-36 61-76 61s-72-24-76-61Z" fill="${shadow}"/>
    <path d="M232 97q68 14 136 0c-12 25-37 41-68 41s-56-16-68-41Z" fill="${color}"/>
    <path d="M224 93c8 35 37 56 76 56s68-21 76-56" fill="none" stroke="${highlight}" stroke-width="2" opacity=".65"/>
  </svg>`;
}

export function shirtImage(tone: ShirtTone) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(createShirtSvg(tone))}`;
}

export function artworkStyle(x: number, y: number, scale: number) {
  return { left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) scale(${scale})` };
}
