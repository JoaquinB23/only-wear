'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCartStore } from '../../store/useCartStore';

interface Talle {
  id: string;
  talle: string;
  precio: number;
  stock: number;
}

interface Producto {
  id: string;
  nombre: string;
  descripcion?: string;
  imagenUrl?: string;
  talles: Talle[];
}

// Productos iniciales de respaldo por si la base de datos aún no tiene carga
const PRODUCTOS_MOCK: Producto[] = [
  {
    id: 'mock-1',
    nombre: 'Remera Classic Heavyweight (Black)',
    descripcion: 'Algodón peinado 24/1 premium. Corte unisex estándar en negro intenso.',
    imagenUrl: '/img/catalog-black.png',
    talles: [
      { id: 't1-s', talle: 'S', precio: 12000, stock: 15 },
      { id: 't1-m', talle: 'M', precio: 12500, stock: 20 },
      { id: 't1-l', talle: 'L', precio: 13000, stock: 12 },
      { id: 't1-xl', talle: 'XL', precio: 13500, stock: 8 },
    ],
  },
  {
    id: 'mock-2',
    nombre: 'Remera Oversize Street Graphic (Forest)',
    descripcion: 'Hombros caídos, cuello cerrado ribeteado. Estampado urbano The Boston.',
    imagenUrl: '/img/catalog-green.png',
    talles: [
      { id: 't2-m', talle: 'M', precio: 14000, stock: 10 },
      { id: 't2-l', talle: 'L', precio: 14500, stock: 14 },
      { id: 't2-xl', talle: 'XL', precio: 15000, stock: 9 },
      { id: 't2-xxl', talle: 'XXL', precio: 15500, stock: 5 },
    ],
  },
  {
    id: 'mock-3',
    nombre: 'Remera Acid Washed Vintage (Grey)',
    descripcion: 'Lavado artesanal con efecto desgastado mineral único en cada pieza.',
    imagenUrl: '/img/catalog-vintage.png',
    talles: [
      { id: 't3-s', talle: 'S', precio: 15000, stock: 6 },
      { id: 't3-m', talle: 'M', precio: 15500, stock: 11 },
      { id: 't3-l', talle: 'L', precio: 16000, stock: 15 },
    ],
  },
];

export default function CatalogoPage() {
  const [productos, setProductos] = useState<Producto[]>(PRODUCTOS_MOCK);
  const [loading, setLoading] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const res = await fetch(`${apiUrl}/catalog`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setProductos(data);
          }
        }
      } catch (err) {
        console.warn('Usando catálogo inicial local mientras el backend no tiene productos cargados.');
      } finally {
        setLoading(false);
      }
    };

    fetchCatalog();
  }, []);

  const handleSelectSize = (productId: string, sizeName: string) => {
    setSelectedSizes((prev) => ({
      ...prev,
      [productId]: sizeName,
    }));
  };

  const handleAddToCart = (producto: Producto) => {
    const chosenSize =
      selectedSizes[producto.id] ||
      (producto.talles.length > 0 ? producto.talles[0].talle : 'U');

    const talleObj = producto.talles.find((t) => t.talle === chosenSize) || producto.talles[0];
    const precio = talleObj ? talleObj.precio : 12000;

    addItem({
      title: producto.nombre,
      size: chosenSize,
      price: precio,
      quantity: 1,
      image: producto.imagenUrl || 'https://i.imgur.com/Qbjm228.png',
      isCustom: false,
    });
  };

  return (
    <div className="catalogo-container">
      {/* Header del Catálogo */}
      <section className="catalogo-hero">
        <span className="hero-tag">Colección Oficial</span>
        <h1 className="hero-title">Catálogo de Prendas</h1>
        <p className="hero-subtitle">
          Descubre nuestras bases de alta calidad listas para comprar o personalizar con tu propio diseño.
        </p>
      </section>

      {/* Grid de Productos */}
      <div className="catalogo-content">
        <div className="products-grid">
          {productos.map((prod) => {
            const currentSize =
              selectedSizes[prod.id] ||
              (prod.talles && prod.talles.length > 0 ? prod.talles[0].talle : 'M');

            const currentTalleObj = prod.talles?.find((t) => t.talle === currentSize);
            const precioActual = currentTalleObj ? currentTalleObj.precio : 12000;
            const stockActual = currentTalleObj ? currentTalleObj.stock : 0;

            return (
              <div key={prod.id} className="product-card">
                <div className="product-image-box">
                  <img
                    src={prod.imagenUrl || 'https://i.imgur.com/Qbjm228.png'}
                    alt={prod.nombre}
                    className="product-image"
                  />
                  <span className="product-stock-badge">
                    {stockActual > 0 ? `Stock: ${stockActual}` : 'Agotado'}
                  </span>
                </div>

                <div className="product-details">
                  <h3 className="product-name">{prod.nombre}</h3>
                  <p className="product-description">{prod.descripcion || 'Remera lisa 100% algodón.'}</p>

                  {/* Selector de Talle */}
                  <div className="product-size-group">
                    <span className="product-size-label">Talle:</span>
                    <div className="product-size-buttons">
                      {prod.talles?.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`btn-talle-chip ${currentSize === t.talle ? 'active' : ''}`}
                          onClick={() => handleSelectSize(prod.id, t.talle)}
                        >
                          {t.talle}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Precio */}
                  <div className="product-price-row">
                    <span className="product-price">${precioActual.toLocaleString('es-AR')}</span>
                  </div>

                  {/* Acciones */}
                  <div className="product-actions">
                    <button
                      type="button"
                      className="btn-add-cart"
                      onClick={() => handleAddToCart(prod)}
                      disabled={stockActual === 0}
                    >
                      {stockActual > 0 ? '🛒 Agregar' : 'Sin Stock'}
                    </button>
                    <Link href="/" className="btn-customize-link" title="Personalizar esta prenda">
                      Estampar ↗
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
