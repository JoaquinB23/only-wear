"use client";

import { useEffect, useRef, useState } from 'react';
import { Canvas, FabricImage } from 'fabric';
import { useCartStore } from '../store/useCartStore';

const PRECIOS_POR_TALLE = {
  S: 12000,
  M: 12500,
  L: 13000,
  XL: 13500,
  XXL: 14000,
};

export default function Personalizador() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fabricCanvas, setFabricCanvas] = useState<Canvas | null>(null);
  const [talleSeleccionado, setTalleSeleccionado] = useState<keyof typeof PRECIOS_POR_TALLE>('M');
  const [hasDesign, setHasDesign] = useState<boolean>(false);

  const addItem = useCartStore((state) => state.addItem);

  // Inicializar Fabric.js en el cliente
  useEffect(() => {
    if (canvasRef.current && !fabricCanvas) {
      const canvas = new Canvas(canvasRef.current, {
        width: 250,
        height: 350,
      });
      setFabricCanvas(canvas);
    }

    return () => {
      if (fabricCanvas) {
        fabricCanvas.dispose();
      }
    };
  }, []);

  // Manejar la subida de imagen (HU3)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && fabricCanvas) {
      const reader = new FileReader();
      reader.onload = (f) => {
        const dataUrl = f.target?.result as string;

        // Limpiar lienzo anterior si queremos solo 1 diseño
        fabricCanvas.clear();

        const imgElement = new window.Image();
        imgElement.src = dataUrl;
        imgElement.onload = () => {
          const img = new FabricImage(imgElement, {
            left: 25,
            top: 50,
          });

          // Escalar la imagen proporcionalmente para que encaje bien en el pecho
          img.scaleToWidth(160);

          // (HU4) Permitir mover, rotar y escalar
          fabricCanvas.add(img);
          fabricCanvas.setActiveObject(img);
          fabricCanvas.renderAll();
          setHasDesign(true);
        };
      };
      reader.readAsDataURL(file);
    }
  };

  const agregarAlCarrito = () => {
    let previewImage = '';

    if (fabricCanvas && hasDesign) {
      // Exportar el estampado en alta calidad
      previewImage = fabricCanvas.toDataURL({
        format: 'png',
        quality: 1,
        multiplier: 1,
      });
    }

    // Agregar al estado global de Zustand (HU8) y abrir el Drawer automáticamente
    addItem({
      title: 'Remera Personalizada 2D',
      size: talleSeleccionado,
      price: PRECIOS_POR_TALLE[talleSeleccionado],
      quantity: 1,
      image: previewImage || 'https://i.imgur.com/Qbjm228.png',
      isCustom: hasDesign,
    });
  };

  return (
    <div className="personalizador-container">
      {/* Hero / Encabezado de la Sección */}
      <section className="hero-banner">
        <span className="hero-tag">Módulo 2D Interactivo</span>
        <h1 className="hero-title">Crea tu propia Remera</h1>
        <p className="hero-subtitle">
          Sube tu estampa, ubícala en el pecho a tu gusto y elige tu talle. 
          Te mostramos el precio al instante y lo agregamos directamente a tu carrito.
        </p>
      </section>

      <main className="main-content">
        {/* Lado Izquierdo: Mockup Visual con Fabric.js */}
        <section className="mockup-section">
          <div className="tshirt-container">
            {/* Imagen de remera lisa de fondo */}
            <img
              src="https://i.imgur.com/Qbjm228.png"
              alt="Remera Lisa de Algodón"
              className="tshirt-image"
            />
            {/* Lienzo superpuesto en el pecho */}
            <div className="canvas-wrapper" title="Área de estampado interactiva">
              <canvas ref={canvasRef} className="fabric-canvas" />
            </div>
          </div>
          <p className="mockup-hint">
            💡 Haz clic sobre tu estampa para moverla, girarla o ajustar su tamaño.
          </p>
        </section>

        {/* Lado Derecho: Controles (HU5) */}
        <section className="controls-section">
          <div className="step-badge">Paso a paso</div>
          <h2 className="section-title">Personalización</h2>
          <p className="section-subtitle">
            Ajusta los detalles de tu prenda antes de pasar por caja.
          </p>

          {/* Control 1: Archivo */}
          <div className="control-group">
            <label className="control-label">
              <span className="step-num">1</span> Sube tu Diseño o Logo
            </label>
            <input
              type="file"
              accept="image/png, image/jpeg, image/webp"
              onChange={handleImageUpload}
              className="file-input"
            />
            <p className="help-text">
              Formatos recomendados: PNG o JPG con fondo transparente.
            </p>
          </div>

          {/* Control 2: Talles */}
          <div className="control-group">
            <label className="control-label">
              <span className="step-num">2</span> Selecciona tu Talle
            </label>
            <div className="size-selector">
              {(
                Object.keys(PRECIOS_POR_TALLE) as Array<
                  keyof typeof PRECIOS_POR_TALLE
                >
              ).map((talle) => (
                <button
                  key={talle}
                  type="button"
                  className={`size-btn ${talleSeleccionado === talle ? 'active' : ''}`}
                  onClick={() => setTalleSeleccionado(talle)}
                >
                  {talle}
                </button>
              ))}
            </div>
            <p className="size-info-text">
              Corte regular unisex. 100% algodón peinado 24/1 premium.
            </p>
          </div>

          {/* Resumen de Precio */}
          <div className="price-container">
            <div className="price-breakdown">
              <span className="price-label">Precio Unitario:</span>
              <span className="price-tag-sub">Talle {talleSeleccionado}</span>
            </div>
            <span className="price-value">
              ${PRECIOS_POR_TALLE[talleSeleccionado].toLocaleString("es-AR")}
            </span>
          </div>

          {/* Botón de Agregar al Carrito */}
          <button
            type="button"
            className="add-to-cart-btn"
            onClick={agregarAlCarrito}
          >
            <span>🛒 Agregar al Carrito</span>
            <span className="arrow-icon">→</span>
          </button>

          <div className="features-guarantee">
            <div className="guarantee-item">✓ Estampado DTG de alta durabilidad</div>
            <div className="guarantee-item">✓ Envíos seguros a todo el país</div>
          </div>
        </section>
      </main>
    </div>
  );
}
