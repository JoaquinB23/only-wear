"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, Eye, EyeOff, ImagePlus, LoaderCircle, PackagePlus, Pencil, Plus, X } from "lucide-react";
import { SugerenciaDescripcion } from "@/components/sugerencia-descripcion";
import { AdminShell, formatARS } from "@/components/admin-shell";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";
import type { CreateCatalogDto, Producto } from "@/types";

interface ProductForm {
  name: string;
  description: string;
  image: string;
  sizes: string[];
  price: string;
  stock: string;
}

const emptyForm: ProductForm = {
  name: "",
  description: "",
  image: "",
  sizes: ["S", "M", "L"],
  price: "",
  stock: "8",
};

const availableSizes = ["S", "M", "L", "XL", "XXL"];

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Producto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [editingProduct, setEditingProduct] = useState<Producto | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [notice, setNotice] = useState("");
  const { user } = useAuth();
  const isAdmin = user?.rol === "ADMINISTRADOR";

  const reloadProducts = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setProducts(await apiService.getProductosAdmin());
    } catch (error) {
      setLoadError(`No pudimos cargar los productos. Revisá que la API y PostgreSQL estén iniciados. ${errorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void reloadProducts();
  }, [isAdmin, reloadProducts]);

  function openCreateForm(): void {
    setEditingProduct(null);
    setForm(emptyForm);
    setNotice("");
    setIsFormOpen(true);
  }

  function openEditForm(product: Producto): void {
    const firstSize = product.talles[0];
    setEditingProduct(product);
    setNotice("");
    setForm({
      name: product.nombre,
      description: product.descripcion ?? "",
      image: product.imagenUrl ?? "",
      sizes: product.talles.map((size) => size.talle),
      price: firstSize && product.talles.every(size => Number(size.precio) === Number(firstSize.precio))
        ? String(Number(firstSize.precio)) : "",
      stock: String(product.talles.reduce((sum, size) => sum + size.stock, 0)),
    });
    setIsFormOpen(true);
  }

  async function selectProductImage(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setNotice("Elegí una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setNotice("La imagen debe pesar menos de 10 MB.");
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la imagen.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const image = canvas.toDataURL("image/jpeg", 0.78);
      if (image.length > 2_450_000) {
        throw new Error("La imagen comprimida es demasiado grande. Probá con otra foto.");
      }
      setForm((current) => ({ ...current, image }));
      setNotice("");
    } catch (error) {
      setNotice(`No se pudo cargar la imagen. ${errorMessage(error)}`);
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const labels = form.sizes;
    const price = Number(form.price);
    const stock = Number(form.stock);
    if (!labels.length || !Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
      setNotice("Revisá los talles, el precio y el stock antes de guardar.");
      return;
    }
    if (!form.image) {
      setNotice("Subí una imagen del producto antes de guardar.");
      return;
    }

    const dto: CreateCatalogDto = {
      nombre: form.name.trim(),
      ...(form.description.trim() ? { descripcion: form.description.trim() } : {}),
      imagenUrl: form.image,
      visible: editingProduct?.visible ?? true,
      talles: labels.map((talle, index) => ({
        talle,
        precio: price,
        ...(editingProduct && stock === editingProduct.talles.reduce((sum, size) => sum + size.stock, 0)
          ? {}
          : { stock: Math.floor(stock / labels.length) + (index < stock % labels.length ? 1 : 0) }),
      })),
    };

    setIsSaving(true);
    setNotice("");
    try {
      const saved = editingProduct
        ? await apiService.updateProducto(editingProduct.id, dto)
        : await apiService.createProducto(dto);
      setProducts((current) => editingProduct
        ? current.map((product) => product.id === saved.id ? saved : product)
        : [saved, ...current]);
      setNotice(`"${saved.nombre}" se guardó en la base de datos y ya existe en el catálogo.`);
      setIsFormOpen(false);
      setForm(emptyForm);
      setEditingProduct(null);
    } catch (error) {
      setNotice(`No se pudo guardar el producto. ${errorMessage(error)}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleFeatured(product: Producto) {
    try {
      if (typeof product.destacado !== "boolean") {
        setNotice("La API de la tienda todavía no admite destacadas. Actualizá el despliegue del backend y volvé a cargar el panel.");
        return;
      }
      const destacado = !product.destacado;
      const updated = await apiService.updateProducto(product.id, { destacado });
      if (updated.destacado !== destacado) {
        setNotice("La tienda no confirmó el cambio. Actualizá la lista de productos y volvé a intentar.");
        return;
      }
      setProducts(current => current.map(item => item.id === updated.id ? updated : item));
      setNotice(destacado ? `Marcaste «${updated.nombre}» como destacada.` : `Quitaste «${updated.nombre}» de las destacadas.`);
    } catch (error) {
      setNotice(errorMessage(error, "No pudimos actualizar las destacadas."));
    }
  }

  async function changeVisibility(product: Producto): Promise<void> {
    try {
      const updated = await apiService.setProductoVisibility(product.id, { visible: !product.visible });
      setProducts((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`"${updated.nombre}" ahora está ${updated.visible ? "visible" : "oculto"} en la tienda.`);
    } catch (error) {
      setNotice(`No se pudo actualizar la visibilidad. ${errorMessage(error)}`);
    }
  }

  return (
    <AdminShell>
      <div className="ow-admin-page-heading">
        <div><span className="ow-eyebrow ow-eyebrow-dark">CATÁLOGO CONECTADO A POSTGRESQL</span><h1>Productos</h1><p>Los cambios se guardan en la base y aparecen en la tienda.</p></div>
        <button type="button" className="ow-primary-button" onClick={openCreateForm}><Plus size={17} /> Nuevo producto</button>
      </div>
      <div className="ow-live-banner"><span className="ow-live-banner-dot" /><span>Conectado al catálogo de la tienda. Las imágenes se optimizan y guardan junto al producto.</span></div>
      {notice && <div className="ow-notice" role="status"><Check size={17} />{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso"><X size={16} /></button></div>}
      {loadError && <div className="ow-notice ow-error-notice" role="alert">{loadError}<button type="button" onClick={() => void reloadProducts()}>Reintentar</button></div>}

      <div className="ow-table-toolbar">
        <div><strong>{products.length} productos</strong><span> · {products.filter((product) => product.visible).length} visibles</span></div>
        <button type="button" onClick={() => void reloadProducts()} disabled={isLoading}>Actualizar</button>
      </div>
      <div className="ow-product-admin-list">
        {isLoading ? (
          <div className="ow-products-loading"><LoaderCircle size={20} /> Cargando productos de la base de datos...</div>
        ) : products.length === 0 && !loadError ? (
          <div className="ow-products-loading">Todavía no hay productos. Creá el primero para publicarlo en la tienda.</div>
        ) : products.map((product) => {
          const stock = product.talles.reduce((sum, size) => sum + size.stock, 0);
          const price = Math.min(...product.talles.map((size) => Number(size.precio)));
          return (
            <article className="ow-admin-product-row" key={product.id}>
              <div className="ow-admin-product-image"><img src={product.imagenUrl || "/images/only-wear-logo.png"} alt="" /></div>
              <div className="ow-admin-product-main"><button className="ow-featured-toggle" type="button" aria-pressed={Boolean(product.destacado)} aria-label={`Destacar ${product.nombre}`} onClick={() => void toggleFeatured(product)}>{product.destacado ? "★ Destacada" : "☆ Destacar"}</button><strong>{product.nombre}</strong><small>{product.talles.map((size) => size.talle).join(" · ") || "Sin talles"}</small></div>
              <div className="ow-admin-product-data"><span>PRECIO</span><strong>{product.talles.length ? formatARS(price) : "—"}</strong></div>
              <div className="ow-admin-product-data"><span>STOCK</span><strong className={stock === 0 ? "ow-stock-empty" : ""}>{stock} un.</strong></div>
              <div className="ow-visibility"><span className={`ow-status-pill ${product.visible ? "is-visible" : "is-hidden"}`}><span />{product.visible ? "Visible" : "Oculto"}</span></div>
              <div className="ow-row-actions">
                <button type="button" onClick={() => openEditForm(product)} aria-label={`Editar ${product.nombre}`} title="Editar"><Pencil size={16} /></button>
                <button type="button" onClick={() => void changeVisibility(product)} aria-label={product.visible ? `Ocultar ${product.nombre}` : `Mostrar ${product.nombre}`} title={product.visible ? "Ocultar" : "Mostrar"}>
                  {product.visible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="ow-admin-disclaimer">Los productos y las imágenes se guardan en PostgreSQL; no se usan datos de ejemplo.</p>

      {isFormOpen && (
        <div className="ow-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) setIsFormOpen(false);
        }}>
          <section className="ow-product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
            <div className="ow-modal-heading">
              <div><span className="ow-panel-kicker">{editingProduct ? "ACTUALIZÁ LA PRENDA" : "SUMÁ ALGO NUEVO"}</span><h2 id="product-modal-title">{editingProduct ? "Editar producto" : "Nuevo producto"}</h2></div>
              <button type="button" onClick={() => setIsFormOpen(false)} aria-label="Cerrar" disabled={isSaving}><X size={19} /></button>
            </div>
            <form onSubmit={(event) => void saveProduct(event)} className="ow-product-form">
              <label>Nombre<input required maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ej. Remera Esencial" /></label>
              <label>Descripción<textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Ej. Verde oliva, estampa blanca en el pecho" /></label>
              <SugerenciaDescripcion nombre={form.name} notas={form.description} aplicar={description => setForm(current => ({ ...current, description }))} />
              <label className="ow-image-upload">Imagen del producto<input required={!form.image} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void selectProductImage(event)} /><small>JPG, PNG o WebP · Máximo 10 MB · Se optimiza automáticamente</small></label>
              {form.image && <div className="ow-image-preview"><img src={form.image} alt="Vista previa del producto" /><button type="button" onClick={() => setForm({ ...form, image: "" })}>Cambiar imagen</button></div>}
              <div className="ow-form-two-col">
                <fieldset className="ow-size-picker">
                  <legend>Talles</legend>
                  {availableSizes.map(size => (
                    <button key={size} type="button" aria-pressed={form.sizes.includes(size)}
                      disabled={editingProduct?.talles.some(item => item.talle === size)}
                      onClick={() => setForm(current => ({
                        ...current,
                        sizes: current.sizes.includes(size)
                          ? current.sizes.filter(item => item !== size)
                          : [...current.sizes, size],
                      }))}>{size}</button>
                  ))}
                </fieldset>
                <label>Precio de la remera (ARS)<input required min="1" type="number" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="24900" /></label>
              </div>
              <label>Stock total<input required min="0" type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} placeholder="8" /></label>
              <div className="ow-form-note"><ImagePlus size={15} /> La foto, el producto, sus talles y el stock se guardan en PostgreSQL.</div>
              <div className="ow-modal-actions"><button type="button" className="ow-cancel-button" onClick={() => setIsFormOpen(false)} disabled={isSaving}>Cancelar</button><button type="submit" className="ow-primary-button" disabled={isSaving}>{isSaving ? <LoaderCircle className="ow-spin" size={16} /> : <PackagePlus size={16} />} {isSaving ? "Guardando..." : "Guardar producto"}</button></div>
            </form>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
