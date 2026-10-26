'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombre, setNombre] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const endpoint = isLogin ? `${apiUrl}/auth/login` : `${apiUrl}/auth/register`;
    const payload = isLogin
      ? { email, password }
      : { email, password, ...(nombre ? { nombre } : {}) };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Error al procesar la solicitud');
      }

      if (data.access_token) {
        localStorage.setItem('onlywear_token', data.access_token);
        setSuccessMsg(
          isLogin
            ? '¡Sesión iniciada con éxito! Token JWT guardado.'
            : '¡Cuenta creada con éxito! Ya estás autenticado.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error de conexión con el backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        {/* Toggle de Pestañas */}
        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${isLogin ? 'active' : ''}`}
            onClick={() => {
              setIsLogin(true);
              setErrorMsg('');
              setSuccessMsg('');
            }}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            className={`auth-tab ${!isLogin ? 'active' : ''}`}
            onClick={() => {
              setIsLogin(false);
              setErrorMsg('');
              setSuccessMsg('');
            }}
          >
            Crear Cuenta
          </button>
        </div>

        <div className="auth-body">
          <h2 className="auth-title">
            {isLogin ? 'Bienvenido a Only-Wear' : 'Únete a Only-Wear'}
          </h2>
          <p className="auth-subtitle">
            {isLogin
              ? 'Accede para gestionar tus pedidos y compras personalizadas.'
              : 'Regístrate para guardar tus diseños y comprar con un clic.'}
          </p>

          {errorMsg && <div className="auth-alert error">{errorMsg}</div>}
          {successMsg && <div className="auth-alert success">{successMsg}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Nombre completo (opcional)</label>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Juan Pérez"
                  className="form-input"
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Correo electrónico</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contraseña</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="form-input"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-auth-submit">
              {loading
                ? 'Conectando...'
                : isLogin
                ? 'Entrar a mi cuenta'
                : 'Registrarme'}
            </button>
          </form>

          <div className="auth-footer-links">
            <Link href="/" className="auth-back-link">
              ← Volver al Personalizador
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
