import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Dato, PaginaLegal, Titular } from "@/components/legal";
import { MOSTRAR_LEGALES } from "@/lib/negocio";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function PrivacidadPage() {
  if (!MOSTRAR_LEGALES) notFound();

  return (
    <PaginaLegal titulo="Política de privacidad">
      <h2>Quién es responsable de tus datos</h2>
      <Titular />

      <h2>Qué datos guardamos</h2>
      <ul>
        <li>De tu cuenta: correo, nombre si lo cargás y contraseña cifrada, que no podemos leer.</li>
        <li>De tus pedidos: productos, importe, teléfono, localidad, dirección y estado del pago.</li>
        <li>De tus diseños: la imagen que subís, su posición, el talle y el color.</li>
        <li>De una solicitud de arrepentimiento: correo, número de pedido y comentario.</li>
      </ul>
      <p>
        Los datos obligatorios son los que necesitamos para tomar, cobrar y entregar el pedido. Sin ellos no podés
        comprar. No guardamos datos de tarjetas.
      </p>

      <h2>Para qué los usamos</h2>
      <p>
        Para gestionar tu cuenta y tus pedidos, coordinar la entrega, avisarte el estado y responder consultas o
        reclamos. No vendemos tus datos ni los usamos para mandarte publicidad.
      </p>

      <h2>Con quién se comparten</h2>
      <p>Usamos estos servicios, que pueden guardar datos fuera de la Argentina:</p>
      <ul>
        <li>Vercel y Railway, donde funcionan la tienda y la base de datos.</li>
        <li>Mercado Pago, para cobrar.</li>
        <li>Cloudinary, para guardar las imágenes.</li>
        <li>Resend, para enviar mails.</li>
        <li>WhatsApp, si nos escribís por ahí.</li>
      </ul>

      <h2>Imágenes que subís</h2>
      <p>
        Cada imagen tiene una dirección difícil de adivinar, pero quien la tenga puede verla. No subas imágenes con
        información privada.
      </p>

      <h2>Qué queda en tu navegador</h2>
      <p>Guardamos tu sesión y tu carrito en el navegador. No usamos cookies de publicidad ni de seguimiento.</p>

      <h2>Tus derechos</h2>
      <p>
        Podés pedir acceso a tus datos, corregirlos, actualizarlos o pedir que los borremos, escribiendo a{" "}
        <Dato de="correo" falta="correo" />. El acceso es gratuito, con intervalos de al menos seis meses, salvo que
        acredites un interés legítimo. Algunos datos de compras pueden conservarse si la ley lo exige.
      </p>
      <p>
        La Agencia de Acceso a la Información Pública es el órgano de control de la Ley 25.326 y recibe denuncias y
        reclamos por incumplimientos sobre datos personales.
      </p>
    </PaginaLegal>
  );
}
