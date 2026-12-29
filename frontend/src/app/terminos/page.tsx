import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Dato, PaginaLegal, Titular } from "@/components/legal";
import { ZONA_NOMBRE } from "@/lib/checkout-rules";
import { MOSTRAR_LEGALES } from "@/lib/negocio";

export const metadata: Metadata = { title: "Términos y condiciones" };

export default function TerminosPage() {
  if (!MOSTRAR_LEGALES) notFound();

  return (
    <PaginaLegal titulo="Términos y condiciones">
      <h2>Quiénes somos</h2>
      <Titular />

      <h2>Cuenta y pedidos</h2>
      <p>Para comprar necesitás una cuenta con un correo y un teléfono donde podamos contactarte.</p>
      <p>
        Los precios están en pesos argentinos. Vale el precio que figura cuando confirmás el pedido. Si una prenda
        se queda sin stock antes de que confirmes, el pedido no se genera.
      </p>

      <h2>Pago</h2>
      <p>
        Podés pagar con Mercado Pago o en efectivo. El efectivo es solo con encuentro local. No recibimos ni
        guardamos los datos de tu tarjeta: el pago se hace en Mercado Pago.
      </p>
      <p>
        Si elegís Mercado Pago y no pagás, cancelamos el pedido automáticamente a partir de las 24 horas de vencido
        el enlace de pago. Mientras un pedido está pendiente, lo podés cancelar desde Mis pedidos.
      </p>

      <h2>Entrega</h2>
      <p>
        Vendemos y entregamos solo en {ZONA_NOMBRE}, con encuentro local o envío en el día. Coordinamos la entrega
        por teléfono o WhatsApp.
      </p>
      <p>Costo del envío: <Dato de="costoEnvio" falta="costo del envío en el día" /></p>

      <h2>Arrepentimiento</h2>
      <p>
        Podés arrepentirte de la compra dentro de los 10 días corridos desde que recibís el producto o desde que
        hiciste el pedido, lo que ocurra último. No tiene costo para vos y los gastos de devolución corren por
        nuestra cuenta. Pedilo desde el <Link href="/arrepentimiento">botón de arrepentimiento</Link>.
      </p>
      <p>
        Remeras personalizadas: <Dato de="personalizadas" falta="si aceptan devoluciones de personalizadas sin fallas" />
      </p>

      <h2>Cambios y fallas</h2>
      <p><Dato de="cambios" falta="política de cambios de talle" /></p>
      <p>Si la prenda llega con una falla o no es la que pediste, escribinos. Conservás los derechos que te da la ley.</p>

      <h2>Tus diseños</h2>
      <p>
        Al subir una imagen, declarás que tenés derecho a usarla y nos autorizás a usarla para producir tu pedido.
        Podemos rechazar diseños que infrinjan la ley o derechos de otras personas.
      </p>

      <h2>Reclamos</h2>
      <p>
        Escribinos primero para resolverlo. También podés reclamar ante Defensa del Consumidor. Estos términos se
        rigen por las leyes argentinas.
      </p>
    </PaginaLegal>
  );
}
