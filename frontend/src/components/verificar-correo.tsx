"use client";

import { useState } from "react";
import { LoaderCircle, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-errors";
import { apiService } from "@/services/api";

/** Aviso para la cuenta que todavía no confirmó su correo. */
export function VerificarCorreo() {
  const { user, refresh } = useAuth();
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(action: () => Promise<string>): Promise<void> {
    setIsBusy(true);
    setNotice(null);
    try {
      setNotice({ ok: true, text: await action() });
    } catch (error) {
      setNotice({ ok: false, text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function check(): Promise<string> {
    // Si ya está confirmado, este aviso desaparece al refrescar la cuenta.
    await refresh();
    return "Todavía no figura como confirmado. Abrí el enlace del mail y probá de nuevo.";
  }

  async function resend(): Promise<string> {
    const { enviado } = await apiService.reenviarVerificacion();
    if (!enviado) await refresh();
    return "Te enviamos un enlace nuevo. Si no lo ves, revisá el correo no deseado.";
  }

  return (
    <div className="ow-checkout-login">
      <Mail size={24} />
      <h2>Confirmá tu correo.</h2>
      <p>
        Para comprar, abrí el enlace que te enviamos a <strong>{user?.email}</strong>.
      </p>
      {notice && (
        <div className={`ow-notice${notice.ok ? "" : " ow-error-notice"}`} role={notice.ok ? "status" : "alert"}>
          {notice.text}
        </div>
      )}
      <div className="ow-auth-actions">
        <button type="button" className="ow-primary-button" disabled={isBusy} onClick={() => void run(check)}>
          {isBusy && <LoaderCircle className="ow-spin" size={16} />} Ya lo confirmé
        </button>
        <button type="button" className="ow-outline-button" disabled={isBusy} onClick={() => void run(resend)}>
          Reenviar mail
        </button>
      </div>
    </div>
  );
}
