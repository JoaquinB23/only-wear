"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Heart, ShieldCheck, Truck } from "lucide-react";
import { formatARS } from "@/components/admin-shell";
import { toStoreProduct, type CatalogProduct } from "@/lib/catalog-products";
import { ZONA_NOMBRE } from "@/lib/checkout-rules";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import { useCartStore } from "@/store/cart-store";

function productSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params.id;
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [message, setMessage] = useState("");
  const addItem = useCartStore((state) => state.addItem);

  const loadProduct = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    setProduct(null);
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId);
      if (isUuid) {
        const result = toStoreProduct(await apiService.getProducto(productId));
        if (result.visible) setProduct(result);
      } else {
        const products = await apiService.getProductos();
        setProduct(products.map(toStoreProduct).find((item) => productSlug(item.name) === productId) ?? null);
      }
    } catch (error) {
      setLoadError(errorMessage(error, "No se pudo conectar con el catálogo."));
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  if (isLoading) {
    return <div className="ow-store ow-products-loading">Cargando producto...</div>;
  }

  if (loadError) {
    return (
      <div className="ow-store ow-empty-state">
        <h3>No pudimos cargar este producto.</h3>
        <p>{loadError}</p>
        <button type="button" onClick={() => void loadProduct()}>Reintentar</button>
      </div>
    );
  }
  const availableSizes = product?.sizes.filter((size) => size.stock > 0) ?? [];
  const selected = availableSizes.find((size) => size.label === selectedSize) ?? availableSizes[0];

  if (!product) {
    return (
      <div className="ow-store ow-not-found">
        <span className="ow-not-found-code">404</span>
        <h1>Esta prenda no está disponible.</h1>
        <p>Puede que ya no exista o que el enlace haya cambiado.</p>
        <Link href="/catalogo" className="ow-dark-button"><ArrowLeft size={17} /> Volver al catálogo</Link>
      </div>
    );
  }

  return (
    <div className="ow-store ow-detail-page">
      <Link href="/catalogo" className="ow-back-link"><ArrowLeft size={16} /> Volver a la colección</Link>
      <div className="ow-detail-grid">
        <div className="ow-detail-image">
          <img src={product.image} alt={product.name} />
          <span className="ow-detail-image-caption">{product.category.toUpperCase()} · ONLY WEAR</span>
        </div>
        <div className="ow-detail-copy">
          <span className="ow-eyebrow ow-eyebrow-dark">COLECCIÓN ONLY WEAR</span>
          <h1>{product.name}</h1>
          <div className="ow-detail-price">
            {selected ? formatARS(selected.price) : formatARS(Math.min(...product.sizes.map((size) => size.price)))}
            <span>Impuestos incluidos</span>
          </div>
          <p className="ow-detail-description">{product.description}</p>

          <div className="ow-detail-section">
            <div className="ow-size-title"><span>Elegí tu talle</span><button type="button" onClick={() => setMessage("Tip: si preferís un calce relajado, elegí un talle más.")}>Guía de talles</button></div>
            <div className="ow-size-options">
              {product.sizes.map((size) => (
                <button
                  type="button"
                  key={size.label}
                  disabled={size.stock === 0}
                  aria-pressed={(selectedSize || availableSizes[0]?.label) === size.label}
                  className={(selectedSize || availableSizes[0]?.label) === size.label ? "is-selected" : ""}
                  onClick={() => {
                    setSelectedSize(size.label);
                    setMessage("");
                  }}
                >
                  {size.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="ow-add-button"
            disabled={availableSizes.length === 0}
            onClick={() => {
              if (!selected) {
                setMessage("Elegí un talle disponible para continuar.");
                return;
              }
              addItem({
                kind: "CATALOGO",
                title: product.name,
                detail: product.category,
                size: selected.label,
                price: selected.price,
                ...(product.image ? { image: product.image } : {}),
                ...(selected.id ? { talleProductoId: selected.id } : {}),
              });
              setMessage(`Agregado al carrito: ${product.name}, talle ${selected.label}.`);
            }}
          >
            {availableSizes.length === 0 ? "Sin stock" : "Agregar al carrito"}
            <ArrowRight size={17} />
          </button>
          {message && <p className="ow-detail-feedback" role="status"><Check size={16} />{message}</p>}

          <div className="ow-detail-perks">
            <div><Truck size={18} /><span>Entregas en {ZONA_NOMBRE}</span></div>
            <div><ShieldCheck size={18} /><span>Calidad que perdura</span></div>
            <div><Heart size={18} /><span>Diseñado con intención</span></div>
          </div>
          <div className="ow-detail-note">Una pieza pensada para usar mucho y elegir siempre.</div>
        </div>
      </div>
    </div>
  );
}
