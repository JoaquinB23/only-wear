"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { apiService } from "@/services/api";
import { toStoreProduct, type CatalogProduct } from "@/lib/catalog-products";
import { formatARS } from "@/components/admin-shell";

function priceRange(product: CatalogProduct): { min: number; max: number } {
  return {
    min: Math.min(...product.sizes.map((size) => size.price)),
    max: Math.max(...product.sizes.map((size) => size.price)),
  };
}

export default function CatalogPage() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [category, setCategory] = useState("Todo");
  const [sortOrder, setSortOrder] = useState("recent");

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

    const matches = visibleProducts.filter((product) => {
      if (!product.name.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es"))) return false;
      if (category !== "Todo" && product.category !== category) return false;
      return product.sizes.some((size) => {
        if (sizeFilter && size.label !== sizeFilter) return false;
        if (min !== null && size.price < min) return false;
        if (max !== null && size.price > max) return false;
        return true;
      });
    });
    if (sortOrder === "oldest") return matches.reverse();
    if (sortOrder === "price-asc") return matches.sort((a, b) => priceRange(a).min - priceRange(b).min);
    if (sortOrder === "price-desc") return matches.sort((a, b) => priceRange(b).min - priceRange(a).min);
    return matches;
  }, [visibleProducts, search, category, sizeFilter, minimum, maximum, sortOrder]);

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
          <span className="ow-eyebrow">RESISTENCIA, CHACO</span>
          <h1>Elegí tu<br />próxima remera.</h1>
          <p>Elegí tu remera y consultá qué talles están disponibles.</p>
          <a href="#productos" className="ow-hero-button">Ver remeras <ArrowRight size={17} /></a>
        </div>
        <div className="ow-hero-image">
          <img
            src="/img/catalog-vintage.png"
            alt="Remera vintage de la colección Only Wear"
          />
        </div>
      </section>

      <section className="ow-collection-intro" id="productos">
        <div>
          <h2>Catálogo</h2>
        </div>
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
            <select aria-label="Ordenar prendas" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="recent">Más recientes</option>
              <option value="oldest">Más antiguas</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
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
    </div>
  );
}
