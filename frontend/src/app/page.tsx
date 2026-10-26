import Link from "next/link";
import { ArrowRight, MoveUpRight, Sparkles } from "lucide-react";
import { HomeTshirtCarousel } from "@/components/home-tshirt-carousel";

const featuredProducts = [
  {
    name: "Remera Esencial",
    category: "GRIS PIEDRA · ALGODÓN",
    price: "$24.900",
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=85",
    href: "/catalogo/remera-esencial",
  },
  {
    name: "Remera Heavy",
    category: "NEGRO · ALGODÓN PESADO",
    price: "$32.900",
    image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=800&q=85",
    href: "/catalogo/remera-pesada",
  },
  {
    name: "Remera Oversize",
    category: "GRAFITO · CALCE AMPLIO",
    price: "$29.900",
    image: "https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=800&q=85",
    href: "/catalogo/remera-oversize",
  },
];

export default function HomePage() {
  return (
    <div className="ow-home">
      <section className="ow-home-hero">
        <div className="ow-home-copy">
          <span className="ow-home-kicker"><Sparkles size={14} /> DIGITAL APPAREL · RESISTENCIA, CHACO, ARGENTINA</span>
          <h1>Tu estilo.<br /><span>Sin límites.</span></h1>
          <p>Ropa para quienes no vienen a encajar.<br />Diseñada para que seas, siempre, vos.</p>
          <div className="ow-home-actions">
            <Link href="/catalogo" className="ow-home-primary">Explorar colección <ArrowRight size={17} /></Link>
            <Link href="/catalogo/remera-esencial" className="ow-home-secondary">Conocé Only Wear <MoveUpRight size={16} /></Link>
          </div>
          <div className="ow-home-proof"><span /><span>HECHO PARA VOS</span><span>·</span><span>HECHO PARA DURAR</span></div>
        </div>
        <HomeTshirtCarousel />
        <div className="ow-home-index">OW — 001</div>
      </section>

      <section className="ow-home-collection">
        <div className="ow-home-section-heading">
          <div><span className="ow-home-section-kicker">ENCONTRÁ TU PRÓXIMO FAVORITO</span><h2>La primera impresión.</h2></div>
          <Link href="/catalogo" className="ow-home-all-link">Ver toda la colección <ArrowRight size={15} /></Link>
        </div>
        <div className="ow-home-products">
          {featuredProducts.map((product, index) => (
            <Link href={product.href} className="ow-home-product" key={product.name}>
              <div className="ow-home-product-image">
                <img src={product.image} alt={product.name} loading="lazy" />
                <span className="ow-home-product-number">0{index + 1}</span>
                <span className="ow-home-product-arrow"><MoveUpRight size={17} /></span>
              </div>
              <div className="ow-home-product-meta"><span>{product.category}</span><span>{product.price}</span></div>
              <h3>{product.name}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="ow-home-signoff">
        <img src="/images/only-wear-logo.png" alt="" />
        <p>No es solo lo que usás.<br /><strong>Es cómo lo hacés tuyo.</strong></p>
        <Link href="/catalogo">Encontrá tu estilo <ArrowRight size={16} /></Link>
      </section>
    </div>
  );
}
