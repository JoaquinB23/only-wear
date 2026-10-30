import type { DemoProduct } from "@/lib/demo-store";
import type { Producto } from "@/types";

export function toStoreProduct(product: Producto): DemoProduct {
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
