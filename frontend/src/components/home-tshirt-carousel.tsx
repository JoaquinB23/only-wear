"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const slides = [
  {
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=90",
    name: "Esencial",
    tone: "Gris piedra",
    number: "01",
  },
  {
    image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=90",
    name: "Heavy",
    tone: "Negro",
    number: "02",
  },
  {
    image: "https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=1200&q=90",
    name: "Oversize",
    tone: "Grafito",
    number: "03",
  },
];

export function HomeTshirtCarousel() {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, []);

  const slide = slides[activeSlide];

  if (!slide) return null;

  function showPrevious(): void {
    setActiveSlide((current) => (current + slides.length - 1) % slides.length);
  }

  function showNext(): void {
    setActiveSlide((current) => (current + 1) % slides.length);
  }

  return (
    <div className="ow-home-visual" aria-roledescription="carrusel de remeras">
      <div className="ow-home-carousel">
        <div className="ow-home-carousel-image" key={slide.number}>
          <img src={slide.image} alt={`Remera ${slide.name} en tono ${slide.tone}`} />
          <div className="ow-home-carousel-shade" />
        </div>
        <div className="ow-home-carousel-topline">
          <span>ONLY WEAR <i /> DIGITAL APPAREL</span>
          <span>{slide.number} / 0{slides.length}</span>
        </div>
        <div className="ow-home-carousel-caption" aria-live="polite">
          <span>REMERAS · NUEVA COLECCIÓN</span>
          <h2>{slide.name}<span>.</span></h2>
          <p>{slide.tone} <i /> Algodón premium</p>
        </div>
        <div className="ow-home-carousel-controls">
          <div className="ow-home-carousel-dots" aria-label="Elegir imagen">
            {slides.map((item, index) => (
              <button
                key={item.number}
                type="button"
                aria-label={`Ver remera ${item.name}`}
                aria-pressed={activeSlide === index}
                className={activeSlide === index ? "is-active" : ""}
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
