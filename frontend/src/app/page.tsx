"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  LoaderCircle,
  MoveUpRight,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { HomeTshirtCarousel } from "@/components/home-tshirt-carousel";
import { formatARS } from "@/components/admin-shell";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { Producto } from "@/types";

const FALLBACK_IMAGE = "/img/remera-base.png";

function featuredPrice(product: Producto): number | null {
  const prices = product.talles
    .filter((size) => size.stock > 0)
    .map((size) => Number(size.precio));
  return prices.length > 0 ? Math.min(...prices) : null;
}

export default function HomePage() {
  const [products, setProducts] = useState<Producto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadFeatured = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setProducts(await apiService.getProductos());
    } catch (error) {
      setLoadError(errorMessage(error, "No pudimos cargar los destacados."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  // Destacados = productos visibles con al menos un talle con stock.
  const featured = useMemo(
    () =>
      products
        .filter(
          (product) =>
            product.visible && product.talles.some((size) => size.stock > 0),
        )
        .slice(0, 3),
    [products],
  );

  return (
    <div className="ow-home">
      <section className="ow-home-hero">
        <div className="ow-home-copy">
          <span className="ow-home-kicker">
            <Sparkles size={14} /> RESISTENCIA, CHACO
          </span>
          <h1>
            Tu diseño.<br />
            <span>Tu remera.</span>
          </h1>
          <p>
            Subí tu estampa, elegí un color y probala sobre una remera lisa.
          </p>
          <div className="ow-home-actions">
            <Link href="/personalizador" className="ow-home-primary">
              Diseñá tu remera <ArrowRight size={17} />
            </Link>
            <Link href="/catalogo" className="ow-home-secondary">
              Explorar colección <MoveUpRight size={16} />
            </Link>
          </div>
        </div>
        <HomeTshirtCarousel products={featured} />
      </section>

      <section className="ow-home-collection">
        <div className="ow-home-section-heading">
          <div>
            <h2>Remeras destacadas</h2>
          </div>
          <Link href="/catalogo" className="ow-home-all-link">
            Ver toda la colección <ArrowRight size={15} />
          </Link>
        </div>

        {isLoading ? (
          <div className="ow-home-products" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div className="ow-home-product ow-home-product-skeleton" key={index}>
                <div className="ow-home-product-image">
                  <LoaderCircle className="ow-spin" size={22} />
                </div>
                <div className="ow-home-product-meta">
                  <span>CARGANDO</span>
                  <span>—</span>
                </div>
                <h3>Buscando prendas…</h3>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="ow-empty-state" role="alert">
            <h3>No pudimos cargar los destacados.</h3>
            <p>{loadError}</p>
            <button type="button" onClick={() => void loadFeatured()}>
              <RefreshCw size={15} /> Reintentar
            </button>
          </div>
        ) : featured.length === 0 ? (
          <div className="ow-empty-state">
            <h3>Todavía no hay prendas publicadas.</h3>
            <p>
              Cuando el catálogo tenga productos visibles con stock, van a aparecer acá.
              Mientras tanto, podés personalizar una remera.
            </p>
            <Link href="/personalizador" className="ow-primary-button">
              Personalizar una remera <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="ow-home-products">
            {featured.map((product, index) => {
              const price = featuredPrice(product);
              return (
                <Link
                  href={`/catalogo/${product.id}`}
                  className="ow-home-product"
                  key={product.id}
                >
                  <div className="ow-home-product-image">
                    <img
                      src={product.imagenUrl || FALLBACK_IMAGE}
                      alt={product.nombre}
                      loading="lazy"
                    />
                    <span className="ow-home-product-number">0{index + 1}</span>
                    <span className="ow-home-product-arrow">
                      <MoveUpRight size={17} />
                    </span>
                  </div>
                  <div className="ow-home-product-meta">
                    <span>{product.talles.some((size) => size.stock > 0) ? "DISPONIBLE" : "AGOTADO"}</span>
                    <span>{price === null ? "Sin precio" : formatARS(price)}</span>
                  </div>
                  <h3>{product.nombre}</h3>
                </Link>
              );
            })}
          </div>
        )}
      </section>


    </div>
  );
}
