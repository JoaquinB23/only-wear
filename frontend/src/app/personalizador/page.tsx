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
} from "lucide-react";
import { apiService, getDesignImageUrl, getToken } from "@/services/api";
import {
  DESIGN_SCALE_STEP,
  MAX_DESIGN_SCALE,
  MIN_DESIGN_SCALE,
  clampDesignScale,
} from "@/lib/personalizer-scale";
import { useCartStore } from "@/store/cart-store";
import type { PrecioPersonalizado, Producto, Talle } from "@/types";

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

// Valores de referencia solo para mostrar la UI si la API no responde.
// El precio que se cobra siempre lo calcula el servidor.
const defaultPrices: PrecioPersonalizado[] = [
  { talle: "S", precio: 24900, updatedAt: "" },
  { talle: "M", precio: 24900, updatedAt: "" },
  { talle: "L", precio: 25900, updatedAt: "" },
  { talle: "XL", precio: 27900, updatedAt: "" },
  { talle: "XXL", precio: 29900, updatedAt: "" },
];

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
  const background = "#eff0ec";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="650" viewBox="0 0 600 650">
    <defs>
      <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${shadow}"/>
        <stop offset=".19" stop-color="${color}"/>
        <stop offset=".5" stop-color="${highlight}"/>
        <stop offset=".82" stop-color="${color}"/>
        <stop offset="1" stop-color="${shadow}"/>
      </linearGradient>
      <linearGradient id="sleeve" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${color}"/>
        <stop offset="1" stop-color="${shadow}"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-20%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="15"/>
      </filter>
    </defs>
    <rect width="600" height="650" fill="${background}"/>
    <ellipse cx="300" cy="600" rx="192" ry="19" fill="#182018" opacity=".14" filter="url(#shadow)"/>
    <ellipse cx="300" cy="598" rx="162" ry="11" fill="#182018" opacity=".1"/>
    <path d="M211 91 151 108 78 140 27 268l92 51 49-79-14 355q146 35 292 0l-14-355 49 79 92-51-51-128-73-32-60-17c-13 43-42 67-89 67s-76-24-89-67Z" fill="url(#cloth)" stroke="${shadow}" stroke-opacity=".42" stroke-width="2"/>
    <path d="m153 117-43 28-45 113 53 30 44-70M447 117l43 28 45 113-53 30-44-70" fill="url(#sleeve)" opacity=".75"/>
    <path d="M212 93c13 43 42 66 88 66s75-23 88-66" fill="none" stroke="${shadow}" stroke-opacity=".7" stroke-width="7"/>
    <path d="M226 95c11 30 34 47 74 47s63-17 74-47c-17 39-42 56-74 56s-57-17-74-56Z" fill="${shadow}" opacity=".42"/>
    <path d="M169 238 156 589m275-351 13 351M124 322l-17 251m369-251 17 251" fill="none" stroke="${highlight}" stroke-opacity=".18" stroke-width="3"/>
    <path d="m182 252 18 48m218-48-18 48M205 554q95 17 190 0" fill="none" stroke="${shadow}" stroke-opacity=".28" stroke-width="2"/>
    <path d="m130 312-13 258m366-258 13 258" fill="none" stroke="${highlight}" stroke-opacity=".13" stroke-width="5"/>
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
  const [products, setProducts] = useState<Producto[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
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

    async function loadProducts(): Promise<void> {
      const [catalogResult, pricesResult] = await Promise.allSettled([
        apiService.getProductos(),
        apiService.getPreciosPersonalizador(),
      ]);

      if (!isCurrent) return;

      if (catalogResult.status === "fulfilled") {
        const availableProducts = (Array.isArray(catalogResult.value)
          ? catalogResult.value
          : []
        ).filter((product) => product.visible);

        if (availableProducts.length > 0) {
          setProducts(availableProducts);
          setSelectedProductId(availableProducts[0]?.id ?? "");
        }
      }

      if (
        pricesResult.status === "fulfilled" &&
        Array.isArray(pricesResult.value) &&
        pricesResult.value.length > 0
      ) {
        setPrecios(pricesResult.value);
        setPriceNotice("");
      } else {
        setPriceNotice(
          "No pudimos cargar los precios del servidor. Mostramos valores de referencia; el precio final se valida al confirmar el pedido.",
        );
      }
    }

    void loadProducts();
    return () => {
      isCurrent = false;
    };
  }, []);

  const selectedProduct = products.find((product) => product.id === selectedProductId);
  const sizes = precios.length > 0 ? precios : defaultPrices;
  const selectedPrecio = sizes.find((size) => size.talle === selectedSize);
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

    const reader = new FileReader();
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
    setPosition({
      x: Math.min(67, Math.max(33, drag.originX + ((event.clientX - drag.startX) / bounds.width) * 100)),
      y: Math.min(57, Math.max(30, drag.originY + ((event.clientY - drag.startY) / bounds.height) * 100)),
    });
  }

  function stopMovingArtwork(): void {
    dragRef.current = null;
  }

  function selectProduct(product: Producto): void {
    setSelectedProductId(product.id);
    setMessage("");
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
        posicionX: position.x,
        posicionY: position.y,
        escala: scale,
        talle: selectedSize,
      });
      // 3) La vista previa del carrito se genera en el navegador.
      const image = await createCartPreview(tone, design, scale, position);

      addCustomDesign({
        title: "Remera personalizada",
        detail: selectedProduct?.nombre ?? "Diseño a medida",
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
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageChange}
            />
          </label>
          {designError && <p className="ow-customizer-error" role="alert">{designError}</p>}

          <div className="ow-customizer-divider" />
          <div className="ow-customizer-option-heading">
            <span className="ow-customizer-step">02 — TU REMERA</span>
            <h2>Elegí modelo y talle</h2>
          </div>

          {products.length > 1 ? (
            <label className="ow-customizer-model-field">
              <span>Modelo base</span>
              <select
                value={selectedProductId}
                onChange={(event) => {
                  const product = products.find((item) => item.id === event.target.value);
                  if (product) selectProduct(product);
                }}
              >
                {products.map((product) => (
                  <option key={product.id} value={product.id}>{product.nombre}</option>
                ))}
              </select>
            </label>
          ) : (
            <div className="ow-customizer-model-chip">
              <span>MODELO BASE</span>
              <strong>{selectedProduct?.nombre ?? "Remera lisa Only Wear"}</strong>
            </div>
          )}

          <div className="ow-customizer-size-label">
            <span>Talle</span>
            <span>Precio por talle</span>
          </div>
          <div className="ow-customizer-sizes">
            {sizes.map((size) => (
              <button
                key={size.talle}
                type="button"
                aria-pressed={selectedSize === size.talle}
                className={selectedSize === size.talle ? "is-selected" : ""}
                onClick={() => {
                  setSelectedSize(size.talle);
                  setMessage("");
                }}
              >
                <strong>{size.talle}</strong>
                <span>{currency.format(Number(size.precio))}</span>
              </button>
            ))}
          </div>

          {priceNotice && (
            <p className="ow-customizer-price-note">{priceNotice}</p>
          )}

          <div className="ow-customizer-price">
            <div>
              <span>Precio del talle {selectedSize}</span>
              <strong>
                {selectedPrecio
                  ? currency.format(Number(selectedPrecio.precio))
                  : "Sin precio"}
              </strong>
            </div>
            <span>El precio cambia según el talle elegido.</span>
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
