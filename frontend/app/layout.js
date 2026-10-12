export const metadata = {
  title: 'Only Wear',
  description: 'Tienda de indumentaria Only Wear',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
