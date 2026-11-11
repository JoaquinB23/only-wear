"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Producto } from "@/types";

const FALLBACK_IMAGE = "/img/remera-base.png";

interface HomeTshirtCarouselProps {
  /** Productos visibles con stock que trae la home desde GET /catalog. */
  products: Producto[];
}

function productTone(product: Producto): string {
  const withStock = product.talles.filter((size) => size.stock > 0);
  const sizes = withStock.length > 0 ? withStock : product.talles;
  const labels = sizes.map((size) => size.talle);
  return labels.length > 0
    ? `Talles ${labels.join(" · ")} · Stock disponible`
    : "Edición limitada";
}

export function HomeTshirtCarousel({ products }: HomeTshirtCarouselProps) {
  const [activeSlide, setActiveSlide] = useState(0);

  const slides =
    products.length > 0
      ? products.map((product, index) => ({
          id: product.id,
          image: product.imagenUrl || FALLBACK_IMAGE,
          name: product.nombre,
          tone: productTone(product),
          number: String(index + 1).padStart(2, "0"),
        }))
      : [
          {
            id: "only-wear",
            image: FALLBACK_IMAGE,
            name: "Only Wear",
            tone: "Personalizá tu remera",
            number: "01",
          },
        ];

  const slideCount = slides.length;

  useEffect(() => {
    if (slideCount <= 1) return;

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slideCount);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slideCount]);

  // Si el catálogo cambia y la cantidad de slides baja, el índice activo puede
  // quedar fuera de rango; el módulo lo mantiene siempre válido.
  const slide = slides[activeSlide % slideCount];

  if (!slide) return null;

  function showPrevious(): void {
    setActiveSlide((current) => (current + slideCount - 1) % slideCount);
  }

  function showNext(): void {
    setActiveSlide((current) => (current + 1) % slideCount);
  }

  return (
    <div className="ow-home-visual" aria-roledescription="carrusel de remeras">
      <div className="ow-home-carousel">
        <div className="ow-home-carousel-image" key={slide.id}>
          <img src={slide.image} alt={`Remera ${slide.name}`} />
          <div className="ow-home-carousel-shade" />
        </div>
        <div className="ow-home-carousel-topline">
          <span>ONLY WEAR <i /> DIGITAL APPAREL</span>
          <span>{slide.number} / {String(slideCount).padStart(2, "0")}</span>
        </div>
        <div className="ow-home-carousel-caption" aria-live="polite">
          <span>REMERAS · NUEVA COLECCIÓN</span>
          <h2>{slide.name}<span>.</span></h2>
          <p>{slide.tone}</p>
        </div>
        <div className="ow-home-carousel-controls">
          <div className="ow-home-carousel-dots" aria-label="Elegir imagen">
            {slides.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Ver remera ${item.name}`}
                aria-pressed={activeSlide % slideCount === index}
                className={activeSlide % slideCount === index ? "is-active" : ""}
                onClick={() => setActiveSlide(index)}
              />
            ))}
          </div>
          <div className="ow-home-carousel-arrows">
            <button type="button" onClick={showPrevious} aria-label="Imagen anterior"><ArrowLeft size={17} /></button>
            <button type="button" onClick={showNext} aria-label="Imagen siguiente"><ArrowRight size={17} /></button>
          </div>
        </div>
        <img className="ow-home-carousel-logo" src="/images/only-wear-logo.png" alt="Only Wear" />
      </div>
      <div className="ow-home-visual-caption"><span>ALGODÓN · DISEÑO · ACTITUD</span><span>EST. 2026</span></div>
    </div>
  );
}
