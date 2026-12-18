import React, { useState } from 'react';
import { Lock, LogIn, Mail, X } from 'lucide-react';

export function AuthModal({
  open,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onSignIn,
  onClose,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const err = await onSignIn(email.trim(), password);
      if (err) {
        setErrorMsg(err);
      } else {
        setPassword('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = `w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${
    isLight
      ? 'bg-slate-50 border-slate-300 text-slate-900'
      : 'bg-slate-950 border-slate-700 text-slate-100'
  }`;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black flex items-center gap-2">
            <LogIn className="w-4 h-4 text-emerald-400" />
            {lang === 'es' ? 'Iniciar Sesión en Supabase' : 'Sign In with Supabase'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-xs leading-relaxed ${mutedText}`}>
          {lang === 'es'
            ? 'Inicia sesión con tu cuenta registrada (ej. MrMerino) para guardar perfiles y torneos en Supabase con tus permisos de administrador.'
            : 'Sign in with your registered account (e.g. MrMerino) so profile edits and new tournaments save to Supabase with your admin permissions.'}
        </p>

        <div className="space-y-3">
          <div>
            <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
              {lang === 'es' ? 'Correo Electrónico' : 'Email'}
            </label>
            <div className="relative">
              <Mail className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
              {lang === 'es' ? 'Contraseña' : 'Password'}
            </label>
            <div className="relative">
              <Lock className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl border text-xs font-bold ${
              isLight ? 'border-slate-300' : 'border-slate-700'
            }`}
          >
            {lang === 'es' ? 'Cancelar' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
          >
            {submitting
              ? lang === 'es'
                ? 'Ingresando...'
                : 'Signing in...'
              : lang === 'es'
                ? 'Iniciar Sesión'
                : 'Sign In'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AuthModal;
