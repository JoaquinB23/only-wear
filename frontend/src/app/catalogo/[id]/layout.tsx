import type { Metadata } from "next";
import { DESCRIPCION, IMAGEN_COMPARTIR } from "@/lib/sitio";
import { getPublicImageUrl } from "@/services/api";
import type { Producto } from "@/types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001").replace(/\/+$/, "");

/** Título, descripción y foto de la prenda para la vista previa al compartir el enlace. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const response = await fetch(`${API_BASE_URL}/catalog/${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 300 },
    });
    if (!response.ok) return {};
    const product = (await response.json()) as Producto;
    const description = product.descripcion?.trim() || DESCRIPCION;
    return {
      title: product.nombre,
      description,
      openGraph: {
        type: "website",
        locale: "es_AR",
        siteName: "Only Wear",
        title: product.nombre,
        description,
        images: [product.imagenUrl ? { url: getPublicImageUrl(product.imagenUrl), alt: product.nombre } : IMAGEN_COMPARTIR],
      },
    };
  } catch {
    // Si la API no responde, quedan los metadatos generales.
    return {};
  }
}

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return children;
}
