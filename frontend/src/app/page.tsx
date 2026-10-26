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

const COLORES_REMERA = [
  { id: 'blanco', nombre: 'Blanco Puro', bg: '#ffffff', filter: 'none', textColor: '#0f172a' },
  { id: 'negro', nombre: 'Negro Streetwear', bg: '#18181b', filter: 'invert(0.9) brightness(0.2) contrast(1.2)', textColor: '#ffffff' },
  { id: 'gris', nombre: 'Gris Melange', bg: '#475569', filter: 'brightness(0.6) contrast(1.1)', textColor: '#ffffff' },
  { id: 'cyber', nombre: 'Cyber Green', bg: '#064e3b', filter: 'sepia(1) hue-rotate(90deg) saturate(3) brightness(0.7)', textColor: '#ffffff' },
];

export default function Personalizador() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const [fabricCanvas, setFabricCanvas] = useState<Canvas | null>(null);
  const [talleSeleccionado, setTalleSeleccionado] = useState<keyof typeof PRECIOS_POR_TALLE>('M');
  const [colorSeleccionado, setColorSeleccionado] = useState(COLORES_REMERA[0]);
  const [hasDesign, setHasDesign] = useState<boolean>(false);

  const addItem = useCartStore((state) => state.addItem);

  // Inicializar Fabric.js de forma segura sin fugas de memoria ni colisiones en navegación
  useEffect(() => {
    if (!canvasRef.current) return;

    // Si ya existe una instancia previa (por hot reload o navegación rápida), destruirla
    if (fabricRef.current) {
      fabricRef.current.dispose();
      fabricRef.current = null;
    }

    const canvas = new Canvas(canvasRef.current, {
      width: 250,
      height: 350,
    });

    fabricRef.current = canvas;
    setFabricCanvas(canvas);

    return () => {
      if (fabricRef.current) {
        fabricRef.current.dispose();
        fabricRef.current = null;
      }
      setFabricCanvas(null);
    };
  }, []);

  // Cargar una imagen en el lienzo (desde URL o File)
  const loadDesignToCanvas = (dataUrl: string) => {
    if (!fabricRef.current) return;
    const canvas = fabricRef.current;

    canvas.clear();

    const imgElement = new window.Image();
    imgElement.crossOrigin = 'anonymous';
    imgElement.src = dataUrl;
    imgElement.onload = () => {
      const img = new FabricImage(imgElement, {
        left: 30,
        top: 60,
      });

      // Escalar la estampa al ancho óptimo del pecho
      img.scaleToWidth(150);

      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.renderAll();
      setHasDesign(true);
    };
  };

  // Manejar la subida de imagen local (HU3)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (f) => {
        const dataUrl = f.target?.result as string;
        loadDesignToCanvas(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  // Plantilla rápida con el logo Only-Wear
  const handleApplyLogoPreset = () => {
    loadDesignToCanvas('/img/logo.png');
  };

  // Centrar el estampado activo
  const handleCenterDesign = () => {
    if (fabricRef.current) {
      const activeObj = fabricRef.current.getActiveObject();
      if (activeObj) {
        fabricRef.current.centerObject(activeObj);
        fabricRef.current.renderAll();
      }
    }
  };

  // Limpiar el diseño
  const handleClearDesign = () => {
    if (fabricRef.current) {
      fabricRef.current.clear();
      setHasDesign(false);
    }
  };

  const agregarAlCarrito = () => {
    let previewImage = '';

    if (fabricRef.current && hasDesign) {
      previewImage = fabricRef.current.toDataURL({
        format: 'png',
        quality: 1,
        multiplier: 1,
      });
    }

    // Agregar al estado global de Zustand (HU8) y abrir el Drawer
    addItem({
      title: `Remera ${colorSeleccionado.nombre}`,
      size: talleSeleccionado,
      price: PRECIOS_POR_TALLE[talleSeleccionado],
      quantity: 1,
      image: previewImage || '/img/logo.png',
      isCustom: hasDesign,
    });
  };

  return (
    <div className="personalizador-container">
      {/* Hero / Encabezado Cyberpunk / Streetwear */}
      <section className="hero-banner">
        <div className="hero-tag-glow">
          <span className="glow-dot"></span> Only-Wear Studio 2D
        </div>
        <h1 className="hero-title">
          DISEÑA TU <span className="text-neon">IDENTIDAD</span>
        </h1>
        <p className="hero-subtitle">
          Elige el color de tu prenda, sube tu logo o estampa y ubícalo a tu gusto con el motor 2D interactivo.
        </p>
      </section>

      <main className="main-content">
        {/* Lado Izquierdo: Mockup Visual con Fabric.js */}
        <section className="mockup-section">
          <div
            className="tshirt-container"
            style={{ backgroundColor: colorSeleccionado.bg }}
          >
            {/* Imagen de base con filtro de color dinámico */}
            <img
              src="/img/remera-base.png"
              alt="Remera Base de Algodón"
              className="tshirt-image"
              style={{ filter: colorSeleccionado.filter }}
            />

            {/* Lienzo superpuesto en el pecho */}
            <div className="canvas-wrapper" title="Área de estampado (Arrastra y escala aquí)">
              <canvas ref={canvasRef} className="fabric-canvas" />
            </div>

            {/* Etiqueta flotante de color */}
            <div className="mockup-color-tag">
              Color: {colorSeleccionado.nombre}
            </div>
          </div>

          {/* Barra de utilidades del Canvas */}
          {hasDesign && (
            <div className="canvas-toolbar">
              <button
                type="button"
                onClick={handleCenterDesign}
                className="btn-toolbar"
                title="Centrar en el pecho"
              >
                🎯 Centrar
              </button>
              <button
                type="button"
                onClick={handleClearDesign}
                className="btn-toolbar btn-danger"
                title="Quitar estampa"
              >
                ✕ Limpiar
              </button>
            </div>
          )}

          <p className="mockup-hint">
            💡 <strong>Arrastra</strong> para mover, <strong>gira</strong> o <strong>estira las esquinas</strong> para ajustar el tamaño.
          </p>
        </section>

        {/* Lado Derecho: Controles (HU5) */}
        <section className="controls-section">
          <div className="step-badge">Personalizador Interactivo</div>
          <h2 className="section-title">Configura tu Prenda</h2>
          <p className="section-subtitle">
            Crea tu combinación ideal en pocos segundos.
          </p>

          {/* Control 1: Color de la prenda */}
          <div className="control-group">
            <label className="control-label">
              <span className="step-num">1</span> Elige el Color de la Remera
            </label>
            <div className="color-selector">
              {COLORES_REMERA.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`color-btn ${colorSeleccionado.id === c.id ? 'active' : ''}`}
                  onClick={() => setColorSeleccionado(c)}
                  title={c.nombre}
                >
                  <span
                    className="color-circle"
                    style={{ backgroundColor: c.bg, border: c.id === 'blanco' ? '1px solid #cbd5e1' : 'none' }}
                  />
                  <span className="color-name">{c.nombre}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Control 2: Subida de Diseño y Presets */}
          <div className="control-group">
            <label className="control-label">
              <span className="step-num">2</span> Sube tu Estampa o usa el Logo
            </label>

            <div className="preset-buttons">
              <button
                type="button"
                onClick={handleApplyLogoPreset}
                className="btn-preset"
              >
                <img src="/img/logo.png" alt="Logo Preset" className="preset-thumb" />
                <span>Estampar Logo Only-Wear</span>
              </button>
            </div>

            <div className="upload-separator">
              <span>o sube tu propio archivo</span>
            </div>

            <input
              type="file"
              accept="image/png, image/jpeg, image/webp"
              onChange={handleImageUpload}
              className="file-input"
            />
            <p className="help-text">
              Recomendado: PNG con fondo transparente para un mejor acabado.
            </p>
          </div>

          {/* Control 3: Talle */}
          <div className="control-group">
            <label className="control-label">
              <span className="step-num">3</span> Selecciona tu Talle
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
              100% Algodón Peinado 24/1. Costuras reforzadas con cuello rib.
            </p>
          </div>

          {/* Resumen de Precio */}
          <div className="price-container">
            <div className="price-breakdown">
              <span className="price-label">Precio Final:</span>
              <span className="price-tag-sub">Talle {talleSeleccionado} • {colorSeleccionado.nombre}</span>
            </div>
            <span className="price-value text-neon">
              ${PRECIOS_POR_TALLE[talleSeleccionado].toLocaleString('es-AR')}
            </span>
          </div>

          {/* Botón de Agregar al Carrito */}
          <button
            type="button"
            className="add-to-cart-btn neon-btn"
            onClick={agregarAlCarrito}
          >
            <span>🛒 Agregar al Carrito</span>
            <span className="arrow-icon">→</span>
          </button>

          <div className="features-guarantee">
            <div className="guarantee-item">✓ Estampado DTG Premium</div>
            <div className="guarantee-item">✓ Envíos a todo el país</div>
            <div className="guarantee-item">✓ Garantía de cambio</div>
          </div>
        </section>
      </main>
    </div>
  );
}
