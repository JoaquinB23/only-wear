"use client";

import Link from "next/link";
import { ChangeEvent, PointerEvent, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { apiService, getDesignImageUrl, getToken } from "@/services/api";
import {
  DESIGN_SCALE_STEP,
  MAX_DESIGN_SCALE,
  MIN_DESIGN_SCALE,
  clampDesignScale,
} from "@/lib/personalizer-scale";
import { useCartStore } from "@/store/cart-store";
import type { PrecioPersonalizado, Talle } from "@/types";

const shirtTones = [
  { id: "chalk", label: "Tiza", color: "#f3f1e9" },
  { id: "ash", label: "Gris humo", color: "#8a8c88" },
  { id: "black", label: "Negro", color: "#252725" },
] as const;

type ShirtTone = (typeof shirtTones)[number]["id"];
type PrintPosition = { x: number; y: number };

function getShirtTone(tone: ShirtTone) {
  return shirtTones.find((option) => option.id === tone) ?? shirtTones[0];
}

const sizes: Talle[] = ["S", "M", "L", "XL", "XXL"];

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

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

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo preparar la vista previa."));
    image.src = source;
  });
}

async function createCartPreview(
  tone: ShirtTone,
  design: string,
  scale: number,
  position: PrintPosition,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1300;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Este navegador no pudo crear la vista previa.");
  }

  const shirt = await loadImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(createShirtSvg(tone))}`,
  );
  context.drawImage(shirt, 0, 0, canvas.width, canvas.height);

  const artwork = await loadImage(design);
  const maxWidth = 156 * scale;
  const maxHeight = 188.5 * scale;
  const ratio = Math.min(maxWidth / artwork.naturalWidth, maxHeight / artwork.naturalHeight);
  const width = artwork.naturalWidth * ratio;
  const height = artwork.naturalHeight * ratio;
  const centerX = (position.x / 100) * canvas.width;
  const centerY = (position.y / 100) * canvas.height;

  context.drawImage(artwork, centerX - width, centerY - height, width * 2, height * 2);
  return canvas.toDataURL("image/png");
}

export default function PersonalizadorPage() {
  const [precios, setPrecios] = useState<PrecioPersonalizado[]>([]);
  const [priceNotice, setPriceNotice] = useState("");
  const [selectedSize, setSelectedSize] = useState<Talle>("M");
  const [tone, setTone] = useState<ShirtTone>("chalk");
  const [design, setDesign] = useState("");
  const [designFile, setDesignFile] = useState<File | null>(null);
  const [designName, setDesignName] = useState("");
  const [designError, setDesignError] = useState("");
  const [message, setMessage] = useState("");
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState<PrintPosition>({ x: 50, y: 44 });
  const [isAdding, setIsAdding] = useState(false);
  const readerRef = useRef<FileReader | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const addCustomDesign = useCartStore((state) => state.addCustomDesign);

  useEffect(() => {
    let isCurrent = true;

    apiService.getPreciosPersonalizador().then(data => {
      if (!isCurrent) return;
      setPrecios(data);
      if (!data.length) setPriceNotice("El precio de la remera lisa todavía no está configurado.");
    }).catch(() => {
      if (isCurrent) setPriceNotice("No pudimos cargar el precio. Volvé a intentar en unos minutos.");
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const selectedPrecio = precios.find(size => size.talle === selectedSize);
  const canAddToCart = Boolean(design && designFile && selectedPrecio && !isAdding);

  function handleImageChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    setMessage("");
    setDesignError("");

    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setDesignError("Elegí una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setDesignError("La imagen debe pesar menos de 5 MB.");
      return;
    }

    readerRef.current?.abort();
    const reader = new FileReader();
    readerRef.current = reader;
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setDesignError("No se pudo leer la imagen. Probá con otro archivo.");
        return;
      }
      setDesign(reader.result);
      setDesignFile(file);
      setDesignName(file.name);
      setPosition({ x: 50, y: 44 });
      setScale(1);
    };
    reader.onerror = () => setDesignError("No se pudo leer la imagen. Probá con otro archivo.");
    reader.readAsDataURL(file);
  }

  function removeArtwork() {
    readerRef.current?.abort();
    dragRef.current = null;
    setDesign("");
    setDesignFile(null);
    setDesignName("");
    setDesignError("");
    setMessage("");
    setPosition({ x: 50, y: 44 });
    setScale(1);
  }

  function startMovingArtwork(event: PointerEvent<HTMLDivElement>): void {
    if (!design) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
    };
  }

  function moveArtwork(event: PointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !stage) return;

    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = drag.originX + ((event.clientX - drag.startX) / bounds.width) * 100;
    const y = drag.originY + ((event.clientY - drag.startY) / bounds.height) * 100;
    setPosition({
      x: Number(Math.min(67, Math.max(33, x)).toFixed(2)),
      y: Number(Math.min(57, Math.max(30, y)).toFixed(2)),
    });
  }

  function stopMovingArtwork(): void {
    dragRef.current = null;
  }



  async function addDesignToCart(): Promise<void> {
    if (!design || !designFile || !selectedPrecio) return;

    if (!getToken()) {
      setDesignError(
        "Iniciá sesión para guardar tu diseño y agregarlo al carrito.",
      );
      return;
    }

    setIsAdding(true);
    setMessage("");
    setDesignError("");
    try {
      // 1) La imagen se sube al backend (Cloudinary o fallback local).
      const uploaded = await apiService.uploadImagen(designFile);
      // 2) El servidor crea el diseño y fija el precio vigente del talle.
      const created = await apiService.createDisenio({
        imagenUrl: getDesignImageUrl(uploaded),
        color: getShirtTone(tone).label,
        posicionX: position.x,
        posicionY: position.y,
        escala: scale,
        talle: selectedSize,
      });
      // 3) La vista previa del carrito se genera en el navegador.
      const image = await createCartPreview(tone, design, scale, position);

      addCustomDesign({
        title: "Remera personalizada",
        detail: "Remera lisa personalizada",
        size: selectedSize,
        price: Number(created.precio),
        image,
        disenioPersonalizadoId: created.id,
        design: {
          image: uploaded.url,
          positionX: position.x,
          positionY: position.y,
          scale,
        },
      });
      setMessage("Diseño guardado y agregado al carrito. Podés seguir personalizando.");
    } catch (error) {
      setDesignError(
        error instanceof Error ? error.message : "No se pudo guardar el diseño en el servidor.",
      );
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <div className="ow-store ow-customizer-page">
      <div className="ow-customizer-breadcrumb">
        <Link href="/catalogo"><ArrowLeft size={15} /> Volver al catálogo</Link>
        <span>PERSONALIZADOR · ONLY WEAR</span>
      </div>

      <header className="ow-customizer-heading">
        <span className="ow-eyebrow ow-eyebrow-dark"><Sparkles size={13} /> HECHO POR VOS, HECHO A MEDIDA</span>
        <h1>Tu idea, en una remera.</h1>
        <p>Subí tu diseño, acomodalo sobre el mockup y elegí el talle que va con vos.</p>
      </header>

      <div className="ow-customizer-workspace">
        <section className="ow-customizer-preview-card" aria-label="Vista previa de tu remera">
          <div className="ow-customizer-preview-top">
            <div>
              <span className="ow-customizer-step">VISTA PREVIA</span>
              <strong>Así se va a ver</strong>
            </div>
            <span className="ow-customizer-preview-status"><span /> MOCKUP INTERACTIVO</span>
          </div>

          <div
            className="ow-customizer-stage"
            ref={stageRef}
            onPointerMove={moveArtwork}
            onPointerUp={stopMovingArtwork}
            onPointerCancel={stopMovingArtwork}
          >
            <img
              className="ow-customizer-shirt"
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(createShirtSvg(tone))}`}
              alt={`Mockup de remera color ${getShirtTone(tone).label}`}
              draggable={false}
            />
            {design ? (
              <div
                className="ow-print-artwork"
                style={{
                  left: `${position.x}%`,
                  top: `${position.y}%`,
                  transform: `translate(-50%, -50%) scale(${scale})`,
                }}
                onPointerDown={startMovingArtwork}
                title="Arrastrá para ubicar tu diseño"
              >
                <img src={design} alt="Tu diseño sobre la remera" draggable={false} />
              </div>
            ) : (
              <div className="ow-print-placeholder">
                <ImagePlus size={22} strokeWidth={1.5} />
                <span>Tu diseño va acá</span>
              </div>
            )}
            <span className="ow-customizer-preview-stamp">ONLY WEAR · PERSONALIZÁ</span>
          </div>

          <div className="ow-customizer-preview-tools">
            <span>Arrastrá el diseño para ubicarlo</span>
            <div>
              <button
                type="button"
                aria-label="Achicar diseño"
                disabled={!design || scale <= MIN_DESIGN_SCALE}
                onClick={() => setScale((value) => clampDesignScale(value - DESIGN_SCALE_STEP))}
              >
                <Minus size={15} />
              </button>
              <span>{Math.round(scale * 100)}%</span>
              <button
                type="button"
                aria-label="Agrandar diseño"
                disabled={!design || scale >= MAX_DESIGN_SCALE}
                onClick={() => setScale((value) => clampDesignScale(value + DESIGN_SCALE_STEP))}
              >
                <Plus size={15} />
              </button>
              <button
                className="ow-customizer-reset"
                type="button"
                aria-label="Centrar diseño"
                title="Centrar diseño"
                disabled={!design}
                onClick={() => {
                  setPosition({ x: 50, y: 44 });
                  setScale(1);
                }}
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          <div className="ow-customizer-color-row">
            <span>Color de la remera</span>
            <div className="ow-customizer-swatches">
              {shirtTones.map(({ id, label, color }) => (
                <button
                  key={id}
                  type="button"
                  className={tone === id ? "is-selected" : ""}
                  onClick={() => setTone(id)}
                  aria-label={label}
                  aria-pressed={tone === id}
                  title={label}
                >
                  <span style={{ backgroundColor: color }} />
                </button>
              ))}
              <span>{getShirtTone(tone).label}</span>
            </div>
          </div>
        </section>

        <section className="ow-customizer-options" aria-label="Opciones de personalización">
          <div className="ow-customizer-option-heading">
            <span className="ow-customizer-step">01 — TU DISEÑO</span>
            <h2>Empezá con tu imagen</h2>
            <p>PNG, JPG o WebP · Hasta 5 MB</p>
          </div>

          <div className="ow-upload-row">
            <label className="ow-upload-zone" htmlFor="custom-design-upload">
              <span className="ow-upload-icon"><ImagePlus size={20} /></span>
              <span className="ow-upload-copy">
                <strong>{designName || "Subí tu diseño"}</strong>
                <small>{designName ? "Elegí otra imagen para reemplazarla" : "Elegí un archivo de tu dispositivo"}</small>
              </span>
              <ArrowRight size={16} />
              <input
                id="custom-design-upload"
                type="file"
                disabled={isAdding}
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageChange}
              />
            </label>
            {design && (
              <button type="button" className="ow-remove-artwork" aria-label="Quitar imagen" title="Quitar imagen" disabled={isAdding} onClick={removeArtwork}>
                <X size={18} />
              </button>
            )}
          </div>
          {designError && <p className="ow-customizer-error" role="alert">{designError}</p>}

          <div className="ow-customizer-divider" />
          <div className="ow-customizer-option-heading">
            <span className="ow-customizer-step">02 — TU REMERA</span>
            <h2>Elegí el talle</h2>
          </div>

          <div className="ow-customizer-model-chip"><span>MODELO BASE</span><strong>Remera lisa Only Wear</strong></div>

          <div className="ow-customizer-size-label">
            <span>Talle</span>

          </div>
          <div className="ow-customizer-sizes">
            {sizes.map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={selectedSize === size}
                className={selectedSize === size ? "is-selected" : ""}
                onClick={() => {
                  setSelectedSize(size);
                  setMessage("");
                }}
              >
                <strong>{size}</strong>

              </button>
            ))}
          </div>

          {priceNotice && (
            <p className="ow-customizer-price-note">{priceNotice}</p>
          )}

          <div className="ow-customizer-price">
            <div>
              <span>Precio de la remera personalizada</span>
              <strong>
                {selectedPrecio
                  ? currency.format(Number(selectedPrecio.precio))
                  : "Sin precio"}
              </strong>
            </div>
            <span>Precio fijo para todos los talles, colores y diseños.</span>
          </div>

          <button
            className="ow-customizer-add"
            type="button"
            disabled={!canAddToCart}
            onClick={() => void addDesignToCart()}
          >
            {isAdding ? "Preparando tu diseño..." : "Agregar diseño al carrito"}
            {message && !isAdding ? <Check size={17} /> : <ArrowRight size={17} />}
          </button>
          {message && <p className="ow-customizer-success" role="status"><Check size={15} />{message}</p>}
          {!design && <p className="ow-customizer-hint">Subí una imagen para habilitar el carrito.</p>}

          <div className="ow-customizer-trust">
            <ShieldCheck size={17} />
            <p>Al finalizar la compra el stock y el precio se validan en el servidor antes de crear el pedido.</p>
          </div>
        </section>
      </div>

      <div className="ow-customizer-footer-note">
        <span>01 · SUBÍ</span><i /><span>02 · PERSONALIZÁ</span><i /><span>03 · ELEGÍ TU TALLE</span>
      </div>
    </div>
  );
}
