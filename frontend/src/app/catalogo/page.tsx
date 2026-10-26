"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { apiService } from "@/services/api";
import { toStoreProduct } from "@/lib/catalog-products";
import type { DemoProduct } from "@/lib/demo-store";
import { formatARS } from "@/components/admin-shell";

function priceRange(product: DemoProduct): { min: number; max: number } {
  return {
    min: Math.min(...product.sizes.map((size) => size.price)),
    max: Math.max(...product.sizes.map((size) => size.price)),
  };
}

export default function CatalogPage() {
  const [products, setProducts] = useState<DemoProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [category, setCategory] = useState("Todo");

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const data = await apiService.getProductos();
      setProducts(data.map(toStoreProduct));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudo conectar con el catálogo.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const visibleProducts = products.filter((product) => product.visible);
  const categories = ["Todo", ...Array.from(new Set(visibleProducts.map((product) => product.category)))];
  const sizes = Array.from(new Set(visibleProducts.flatMap((product) => product.sizes.map((size) => size.label)))).sort();

  const filteredProducts = useMemo(() => {
    const min = minimum === "" ? null : Number(minimum);
    const max = maximum === "" ? null : Number(maximum);

    return visibleProducts.filter((product) => {
      if (!product.name.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es"))) return false;
      if (category !== "Todo" && product.category !== category) return false;
      return product.sizes.some((size) => {
        if (sizeFilter && size.label !== sizeFilter) return false;
        if (min !== null && size.price < min) return false;
        if (max !== null && size.price > max) return false;
        return true;
      });
    });
  }, [visibleProducts, search, category, sizeFilter, minimum, maximum]);

  if (isLoading) {
    return <div className="ow-store ow-products-loading">Cargando prendas del catálogo...</div>;
  }

  if (loadError) {
    return (
      <div className="ow-store ow-empty-state">
        <h3>No pudimos conectar con la tienda.</h3>
        <p>Revisá que la API y PostgreSQL estén iniciados. {loadError}</p>
        <button type="button" onClick={() => void loadProducts()}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className="ow-store">
      <section className="ow-hero">
        <div className="ow-hero-copy">
          <span className="ow-eyebrow"><Sparkles size={14} /> NUEVA TEMPORADA · 2026</span>
          <h1>Vestite como<br />te sentís.</h1>
          <p>Prendas honestas, diseño que perdura.<br className="ow-desktop-break" /> Encontrá tu próximo favorito.</p>
          <a href="#productos" className="ow-hero-button">Explorar colección <ArrowRight size={17} /></a>
          <span className="ow-hero-footnote">DISEÑADO PARA ACOMPAÑARTE</span>
        </div>
        <div className="ow-hero-image">
          <img
            src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1500&q=90"
            alt="Colección de ropa urbana Only Wear"
          />
          <div className="ow-hero-image-label"><span>01 / 04</span><span>CAPAS PARA CADA DÍA</span></div>
          <div className="ow-hero-roundel">HECHO<br />PARA<br /><strong>VOS</strong></div>
        </div>
      </section>

      <section className="ow-collection-intro" id="productos">
        <div>
          <span className="ow-eyebrow ow-eyebrow-dark">LA COLECCIÓN</span>
          <h2>Menos, pero mejor.</h2>
        </div>
        <p>Clásicos cotidianos y piezas para destacar.<br />Encontrá prendas que se quedan con vos.</p>
      </section>

      <section className="ow-catalog-layout">
        <aside className="ow-filter-panel">
          <div className="ow-filter-title"><SlidersHorizontal size={17} /> Filtrar por</div>
          <label className="ow-field-label" htmlFor="catalog-search">Buscar</label>
          <div className="ow-search-field">
            <Search size={17} />
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre de producto"
            />
          </div>

          <label className="ow-field-label" htmlFor="catalog-category">Categoría</label>
          <select id="catalog-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>

          <label className="ow-field-label" htmlFor="catalog-size">Talle</label>
          <select id="catalog-size" value={sizeFilter} onChange={(event) => setSizeFilter(event.target.value)}>
            <option value="">Todos los talles</option>
            {sizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>

          <span className="ow-field-label">Precio (ARS)</span>
          <div className="ow-price-fields">
            <input
              type="number"
              min="0"
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
              placeholder="Desde"
              aria-label="Precio mínimo"
            />
            <span>—</span>
            <input
              type="number"
              min="0"
              value={maximum}
              onChange={(event) => setMaximum(event.target.value)}
              placeholder="Hasta"
              aria-label="Precio máximo"
            />
          </div>
          <button
            type="button"
            className="ow-clear-filters"
            onClick={() => {
              setSearch("");
              setSizeFilter("");
              setMinimum("");
              setMaximum("");
              setCategory("Todo");
            }}
          >
            Limpiar filtros
          </button>
        </aside>

        <div className="ow-catalog-results">
          <div className="ow-category-tabs" aria-label="Categorías">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={category === item ? "is-selected" : ""}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="ow-results-heading">
            <p><strong>{filteredProducts.length}</strong> prendas para vos</p>
            <span>ORDENADO POR: DESTACADOS <ArrowDown size={13} /></span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="ow-empty-state">
              <Search size={27} />
              <h3>No encontramos prendas con esos filtros.</h3>
              <p>Probá con otra búsqueda o cambiá los filtros.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSizeFilter("");
                  setMinimum("");
                  setMaximum("");
                  setCategory("Todo");
                }}
              >
                Ver toda la colección
              </button>
            </div>
          ) : (
            <div className="ow-product-grid">
              {filteredProducts.map((product, index) => {
                const range = priceRange(product);
                const availableSizes = product.sizes.filter((size) => size.stock > 0);
                return (
                  <article className="ow-product-card" key={product.id}>
                    <Link href={`/catalogo/${product.id}`} className="ow-product-image">
                      <img src={product.image} alt={product.name} loading={index > 2 ? "lazy" : "eager"} />
                      {index === 0 && <span className="ow-product-tag">MÁS ELEGIDO</span>}
                      <span className="ow-product-view">Ver prenda <ArrowRight size={15} /></span>
                    </Link>
                    <div className="ow-product-info">
                      <div className="ow-product-meta"><span>{product.category}</span><span>{availableSizes.length ? "DISPONIBLE" : "AGOTADO"}</span></div>
                      <Link href={`/catalogo/${product.id}`} className="ow-product-name">{product.name}</Link>
                      <div className="ow-product-bottom">
                        <span className="ow-product-price">
                          {range.min === range.max ? formatARS(range.min) : `Desde ${formatARS(range.min)}`}
                        </span>
                        <span className="ow-size-list">
                          {product.sizes.map((size) => size.label).join(" · ")}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <div className="ow-bottom-note">HECHO CON INTENCIÓN <span>·</span> ONLY WEAR, BUENOS AIRES</div>
    </div>
  );
}
