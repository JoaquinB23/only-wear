import type { Metadata } from 'next';
import './globals.css';
import Navbar from '../components/Navbar';
import CartDrawer from '../components/CartDrawer';
import Footer from '../components/Footer';

export const metadata: Metadata = {
  title: 'Only-Wear | Tienda & Diseñador de Moda',
  description: 'Plataforma e-commerce de ropa y personalización de prendas a medida',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/img/logo.png' },
    ],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <Navbar />
        <div className="page-wrapper">{children}</div>
        <CartDrawer />
        <Footer />
      </body>
    </html>
  );
}
