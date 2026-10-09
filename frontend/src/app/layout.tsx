import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Only-Wear | Tienda & Diseñador de Moda',
  description: 'Plataforma e-commerce de ropa y personalización de prendas a medida',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
