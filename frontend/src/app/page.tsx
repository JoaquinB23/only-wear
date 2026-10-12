"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, FabricImage } from "fabric";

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
  const [talleSeleccionado, setTalleSeleccionado] =
    useState<keyof typeof PRECIOS_POR_TALLE>("M");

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
            left: 20,
            top: 50,
          });

          // Escalar la imagen si es muy grande para que quepa en el pecho
          img.scaleToWidth(150);

          // (HU4) Fabric.js ya permite arrastrar y escalar por defecto
          fabricCanvas.add(img);
          fabricCanvas.setActiveObject(img);
          fabricCanvas.renderAll();
        };
      };
      reader.readAsDataURL(file);
    }
  };

  const agregarAlCarrito = () => {
    if (fabricCanvas) {
      // Obtener la imagen final del diseño
      const dataUrl = fabricCanvas.toDataURL({
        format: "png",
        quality: 1,
        multiplier: 0,
      });
      console.log("Diseño final:", dataUrl);
      console.log(
        "Talle:",
        talleSeleccionado,
        "Precio:",
        PRECIOS_POR_TALLE[talleSeleccionado],
      );
      alert(
        `¡Diseño en talle ${talleSeleccionado} agregado al carrito con éxito!`,
      );
    }
  };

  return (
    <div className="personalizador-container">
      <header className="header">
        <h1>
          Only-Wear <span className="badge">Beta</span>
        </h1>
        <a href="http://localhost:3001/api">Documentación de la API</a>
      </header>

      <main className="main-content">
        {/* Lado Izquierdo: Mockup Visual */}
        <section className="mockup-section">
          <div className="tshirt-container">
            {/* Imagen de remera lisa de fondo */}
            <img
              src="https://i.imgur.com/Qbjm228.png"
              alt="Remera Lisa"
              className="tshirt-image"
            />
            {/* Lienzo superpuesto en el pecho */}
            <div className="canvas-wrapper">
              <canvas ref={canvasRef} className="fabric-canvas" />
            </div>
          </div>
        </section>

        {/* Lado Derecho: Controles (HU5) */}
        <section className="controls-section">
          <h2 className="section-title">Diseña tu propia remera</h2>
          <p className="section-subtitle">
            Sube tu logo, ajusta el tamaño, ubícalo y elige tu talle.
          </p>

          <div className="control-group">
            <label className="control-label">1. Sube tu Diseño</label>
            <input
              type="file"
              accept="image/png, image/jpeg"
              onChange={handleImageUpload}
              className="file-input"
            />
            <p className="help-text">
              Tip: Arrastra la imagen en la remera para moverla y usa los bordes
              para achicar o agrandar (entre 50% y 150%).
            </p>
          </div>

          <div className="control-group">
            <label className="control-label">2. Elige el Talle</label>
            <div className="size-selector">
              {(
                Object.keys(PRECIOS_POR_TALLE) as Array<
                  keyof typeof PRECIOS_POR_TALLE
                >
              ).map((talle) => (
                <button
                  key={talle}
                  className={`size-btn ${talleSeleccionado === talle ? "active" : ""}`}
                  onClick={() => setTalleSeleccionado(talle)}
                >
                  {talle}
                </button>
              ))}
            </div>
          </div>

          <div className="price-container">
            <span className="price-label">Precio Total:</span>
            <span className="price-value">
              ${PRECIOS_POR_TALLE[talleSeleccionado].toLocaleString("es-AR")}
            </span>
          </div>

          <button className="add-to-cart-btn" onClick={agregarAlCarrito}>
            🛒 Agregar al Carrito
          </button>
        </section>
      </main>
    </div>
  );
}
