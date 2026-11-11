import type { Producto } from "@/types";

export interface CatalogSize {
  /** id del TalleProducto en el backend. */
  id: string;
  label: string;
  price: number;
  stock: number;
}

/** Vista normalizada de Producto para las pantallas de tienda. */
export interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
  visible: boolean;
  sizes: CatalogSize[];
}

export function toStoreProduct(product: Producto): CatalogProduct {
  const name = product.nombre;
  const normalizedName = name.toLocaleLowerCase("es");
  const category = normalizedName.startsWith("remera")
    ? "Remeras"
    : normalizedName.startsWith("camisa")
      ? "Camisas"
      : "Prendas";

  return {
    id: product.id,
    name,
    description: product.descripcion ?? "",
    category,
    image: product.imagenUrl ?? "",
    visible: product.visible,
    sizes: product.talles.map((size) => ({
      id: size.id,
      label: size.talle,
      price: Number(size.precio),
      stock: size.stock,
    })),
  };
}
