import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  LogIn,
  Mail,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import Flag from './Flag';

function GoogleMark({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3a7.18 7.18 0 0 1-10.69-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.18 7.18 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

function DiscordMark({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.25a18.3 18.3 0 0 0-5.48 0c-.17-.39-.41-.87-.62-1.25a.08.08 0 0 0-.08-.04A19.7 19.7 0 0 0 3.67 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}

export function AuthModal({
  open,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  claimMember = null,
  onSignIn,
  onSignUp,
  onMagicLink,
  onOAuthSignIn,
  onClose,
}) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'magic'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setInfoMsg('');
    setPassword('');
    setConfirmPassword('');
    if (claimMember) {
      setMode('signup');
      if (claimMember.email) {
        setEmail(claimMember.email);
      }
    } else {
      setMode('signin');
    }
  }, [open, claimMember]);

  if (!open) return null;

  const handleOAuth = async (provider) => {
    if (!onOAuthSignIn) return;
    setOauthLoading(provider);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const err = await onOAuthSignIn(provider);
      if (err) {
        setErrorMsg(err);
      }
    } finally {
      setOauthLoading('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) return;

    if (mode === 'magic') {
      if (!onMagicLink) return;
      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const res = await onMagicLink(trimmedEmail);
        if (res?.error) {
          setErrorMsg(res.error);
        } else {
          setInfoMsg(
            res?.message ||
              (lang === 'es'
                ? `Te enviamos un enlace mágico a ${trimmedEmail}. Ábrelo desde tu correo para entrar automáticamente.`
                : `Magic sign-in link sent to ${trimmedEmail}. Open your email and tap the link to sign in automatically.`)
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) return;
    if (mode === 'signup') {
      if (password.length < 6) {
        setErrorMsg(
          lang === 'es'
            ? 'La contraseña debe tener al menos 6 caracteres.'
            : 'Password must be at least 6 characters long.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(
          lang === 'es' ? 'Las contraseñas no coinciden.' : 'Passwords do not match.'
        );
        return;
      }
      if (!onSignUp) return;
      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const res = await onSignUp(trimmedEmail, password, claimMember?.gamertag || '');
        if (res?.error) {
          setErrorMsg(res.error);
        } else if (res?.needsEmailConfirmation) {
          setPassword('');
          setConfirmPassword('');
          setInfoMsg(
            lang === 'es'
              ? `¡Cuenta creada! Revisa ${trimmedEmail} y haz clic en el correo de confirmación para terminar de vincular tu perfil.`
              : `Account created! Check ${trimmedEmail} and click the confirmation email to finish linking your profile.`
          );
        } else {
          setPassword('');
          setConfirmPassword('');
          onClose();
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Standard Sign In
    setSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const err = await onSignIn(trimmedEmail, password);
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

  const tabButtonClass = (active) =>
    `flex-1 py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
      active
        ? 'bg-emerald-600 text-white shadow'
        : isLight
          ? 'text-slate-600 hover:bg-slate-200/70'
          : 'text-slate-400 hover:text-white hover:bg-slate-800'
    }`;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black flex items-center gap-2">
            {claimMember ? (
              <>
                <UserCheck className="w-4 h-4 text-emerald-400" />
                {lang === 'es'
                  ? `Reclamar Perfil: ${claimMember.gamertag}`
                  : `Claim Profile: ${claimMember.gamertag}`}
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4 text-emerald-400" />
                {lang === 'es' ? 'Acceso a Liga Salvadoreña' : 'Sign In to Liga Salvadoreña'}
              </>
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Highlighted Claim Banner when arriving via ?claim=<memberId> */}
        {claimMember && (
          <div
            className={`p-3.5 rounded-xl border flex items-center gap-3 ${
              isLight
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-emerald-500/10 border-emerald-500/30'
            }`}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0 overflow-hidden"
              style={{ backgroundColor: claimMember.color || '#10b981' }}
            >
              {claimMember.avatarUrl ? (
                <img
                  src={claimMember.avatarUrl}
                  alt={claimMember.gamertag}
                  className="w-full h-full object-cover"
                />
              ) : (
                (claimMember.gamertag || 'P')[0].toUpperCase()
              )}
            </div>
            <div className="min-w-0 text-xs">
              <p className="font-black flex items-center gap-1.5 flex-wrap">
                <span>{claimMember.gamertag}</span>
                <Flag country={claimMember.country} />
              </p>
              <p className={`text-[11px] leading-snug ${mutedText}`}>
                {claimMember.email
                  ? lang === 'es'
                    ? `Reservado para ${claimMember.email}. Inicia sesión con ese correo para vincular tu perfil.`
                    : `Reserved for ${claimMember.email}. Sign in with that email to link this profile.`
                  : lang === 'es'
                    ? 'Usa Google, Discord, un enlace mágico o crea una contraseña para vincular tu cuenta a este jugador.'
                    : 'Use Google, Discord, a magic email link, or create a password to link your account to this player.'}
              </p>
            </div>
          </div>
        )}

        {/* OAuth Quick Buttons (Google / Gmail & Discord) */}
        {onOAuthSignIn && (
          <div className="space-y-2">
            <button
              type="button"
              disabled={Boolean(oauthLoading) || submitting}
              onClick={() => handleOAuth('google')}
              className={`w-full py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 ${
                isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-100'
              }`}
            >
              <GoogleMark className="w-4 h-4 shrink-0" />
              {oauthLoading === 'google'
                ? lang === 'es'
                  ? 'Conectando con Google...'
                  : 'Connecting to Google...'
                : lang === 'es'
                  ? 'Continuar con Google (Gmail)'
                  : 'Continue with Google (Gmail)'}
            </button>

            <button
              type="button"
              disabled={Boolean(oauthLoading) || submitting}
              onClick={() => handleOAuth('discord')}
              className="w-full py-2.5 px-4 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
            >
              <DiscordMark className="w-4 h-4 shrink-0" />
              {oauthLoading === 'discord'
                ? lang === 'es'
                  ? 'Conectando con Discord...'
                  : 'Connecting to Discord...'
                : lang === 'es'
                  ? 'Continuar con Discord'
                  : 'Continue with Discord'}
            </button>
          </div>
        )}

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className={`h-px flex-1 ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
          <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            {lang === 'es' ? 'o con correo' : 'or with email'}
          </span>
          <div className={`h-px flex-1 ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
        </div>

        {/* Mode Switcher: Sign In / Create Account / Magic Link */}
        <div
          className={`p-1 rounded-xl border flex items-center gap-1 ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/80 border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={tabButtonClass(mode === 'signin')}
          >
            {lang === 'es' ? 'Iniciar Sesión' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={tabButtonClass(mode === 'signup')}
          >
            {lang === 'es' ? 'Crear Cuenta' : 'Create Account'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('magic');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={tabButtonClass(mode === 'magic')}
          >
            {lang === 'es' ? 'Enlace Mágico' : 'Magic Link'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
              {lang === 'es' ? 'Correo Electrónico' : 'Email'}
            </label>
            <div className="relative">
              <Mail
                className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
              />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className={inputClass}
              />
            </div>
          </div>

          {mode !== 'magic' && (
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Contraseña' : 'Password'}
              </label>
              <div className="relative">
                <Lock
                  className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="password"
                  required
                  minLength={mode === 'signup' ? 6 : undefined}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                {lang === 'es' ? 'Confirmar Contraseña' : 'Confirm Password'}
              </label>
              <div className="relative">
                <Lock
                  className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {mode === 'magic' && (
            <p className={`text-[11px] leading-relaxed ${mutedText}`}>
              {lang === 'es'
                ? 'Sin contraseña: te enviaremos un enlace seguro a tu correo para iniciar sesión con un solo toque.'
                : 'No password needed: we will email you a one-click sign-in link that logs you straight into your account.'}
            </p>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-bold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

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
              disabled={submitting || Boolean(oauthLoading)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
            >
              {mode === 'signup' ? (
                <UserPlus className="w-3.5 h-3.5" />
              ) : mode === 'magic' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              {submitting
                ? lang === 'es'
                  ? 'Procesando...'
                  : 'Please wait...'
                : mode === 'signup'
                  ? claimMember
                    ? lang === 'es'
                      ? 'Crear Cuenta y Reclamar'
                      : 'Create Account & Claim'
                    : lang === 'es'
                      ? 'Crear Cuenta'
                      : 'Create Account'
                  : mode === 'magic'
                    ? lang === 'es'
                      ? 'Enviar Enlace Mágico'
                      : 'Send Magic Link'
                    : lang === 'es'
                      ? 'Iniciar Sesión'
                      : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AuthModal;
