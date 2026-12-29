import type { Metadata } from "next";
import { SiteFrame } from "@/components/site-frame";
import { AuthProvider } from "@/hooks/useAuth";
import { DESCRIPCION, IMAGEN_COMPARTIR, SITIO_URL } from "@/lib/sitio";
import "./only-wear.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO_URL),
  title: { default: "Only Wear · Remeras en Resistencia", template: "%s · Only Wear" },
  description: DESCRIPCION,
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Only Wear",
    title: "Only Wear · Remeras en Resistencia",
    description: DESCRIPCION,
    images: [IMAGEN_COMPARTIR],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="ow-site-body">
        <AuthProvider>
          <SiteFrame>{children}</SiteFrame>
        </AuthProvider>
      </body>
    </html>
  );
}
