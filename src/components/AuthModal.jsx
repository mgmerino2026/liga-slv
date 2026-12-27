import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import Flag from './Flag';

export function AuthModal({
  open,
  lang,
  onChangeLang,
  isLight,
  surfaceBg,
  mutedText,
  claimMember = null,
  passwordRecoveryMode = false,
  onSignIn,
  onSignUp,
  onMagicLink,
  onPasswordResetEmail,
  onUpdatePassword,
  onClose,
}) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'magic' | 'reset' | 'recovery'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [magicCooldown, setMagicCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (magicCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setMagicCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [magicCooldown]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setInfoMsg('');
    setPassword('');
    setConfirmPassword('');
    if (passwordRecoveryMode) {
      setMode('recovery');
    } else if (claimMember) {
      setMode('signup');
      if (claimMember.email) {
        setEmail(claimMember.email);
      }
    } else {
      setMode('signin');
    }
  }, [open, claimMember, passwordRecoveryMode]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Complete password recovery / set new password after email reset link
    if (mode === 'recovery') {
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
      if (!onUpdatePassword) return;
      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const res = await onUpdatePassword(password);
        if (res?.error) {
          setErrorMsg(res.error);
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

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) return;

    // Request password reset / set-password email
    if (mode === 'reset') {
      if (!onPasswordResetEmail || magicCooldown > 0) return;
      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const res = await onPasswordResetEmail(trimmedEmail);
        if (res?.error) {
          setErrorMsg(res.error);
        } else {
          setMagicCooldown(60);
          setInfoMsg(
            lang === 'es'
              ? `Enviamos un enlace para crear o restablecer tu contraseña a ${trimmedEmail}. Ábrelo desde tu correo para elegir una nueva contraseña.`
              : `We sent a password setup/reset link to ${trimmedEmail}. Open your email and tap the link to choose your new password.`
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'magic') {
      if (!onMagicLink || magicCooldown > 0) return;
      setSubmitting(true);
      setErrorMsg('');
      setInfoMsg('');
      try {
        const res = await onMagicLink(trimmedEmail, claimMember?.gamertag || '');
        if (res?.error) {
          setErrorMsg(res.error);
        } else {
          setMagicCooldown(60);
          setInfoMsg(
            res?.message ||
              (lang === 'es'
                ? `Te enviamos un enlace mágico a ${trimmedEmail}. Revisa tu bandeja (o Spam) y ábrelo para entrar automáticamente.`
                : `Magic sign-in link sent to ${trimmedEmail}. Check your inbox (or Spam folder) and tap the link to sign in automatically.`)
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
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-black flex items-center gap-2 min-w-0">
            {mode === 'recovery' ? (
              <>
                <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {lang === 'es' ? 'Establecer Nueva Contraseña' : 'Set Your New Password'}
                </span>
              </>
            ) : mode === 'reset' ? (
              <>
                <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {lang === 'es' ? 'Crear o Restablecer Contraseña' : 'Set or Reset Password'}
                </span>
              </>
            ) : claimMember ? (
              <>
                <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {lang === 'es'
                    ? `Reclamar Perfil: ${claimMember.gamertag}`
                    : `Claim Profile: ${claimMember.gamertag}`}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {lang === 'es' ? 'Acceso a Liga Salvadoreña' : 'Sign In to Liga Salvadoreña'}
                </span>
              </>
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'es' ? 'Cerrar' : 'Close'}
            className="p-1.5 rounded-lg hover:bg-slate-800/40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Language Switcher (Español / English) */}
        {onChangeLang && (
          <div
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
            }`}
          >
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${mutedText}`}>
              <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{lang === 'es' ? 'Idioma / Language' : 'Language / Idioma'}</span>
            </span>
            <div
              className={`inline-flex items-center p-0.5 rounded-lg border ${
                isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeLang('es')}
                aria-pressed={lang === 'es'}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  lang === 'es'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  lang === 'en'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>
        )}

        {/* Highlighted Claim Banner when arriving via ?claim=<memberId> */}
        {claimMember && mode !== 'recovery' && mode !== 'reset' && (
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
                    ? 'Crea una cuenta con tu correo y contraseña (o usa un enlace mágico) para vincular tu perfil.'
                    : 'Create an Email & Password account (or use a Magic Link) to link your player profile.'}
              </p>
            </div>
          </div>
        )}

        {/* Mode Switcher: Sign In / Create Account / Magic Link */}
        {mode !== 'recovery' && mode !== 'reset' && (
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
        )}

        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`inline-flex items-center gap-1 text-xs font-bold hover:text-emerald-400 transition-colors ${mutedText}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'es' ? 'Volver a Iniciar Sesión' : 'Back to Sign In'}
          </button>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode !== 'recovery' && (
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
                  placeholder={lang === 'es' ? 'tu@correo.com' : 'you@example.com'}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {mode !== 'magic' && mode !== 'reset' && (
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                {mode === 'recovery'
                  ? lang === 'es'
                    ? 'Nueva Contraseña'
                    : 'New Password'
                  : lang === 'es'
                    ? 'Contraseña'
                    : 'Password'}
              </label>
              <div className="relative">
                <Lock
                  className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="password"
                  required
                  minLength={mode === 'signup' || mode === 'recovery' ? 6 : undefined}
                  autoComplete={
                    mode === 'signup' || mode === 'recovery'
                      ? 'new-password'
                      : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
              {mode === 'signin' && onPasswordResetEmail && (
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 transition-colors"
                  >
                    {lang === 'es'
                      ? '¿Olvidaste o necesitas crear una contraseña?'
                      : 'Forgot or need to set a password?'}
                  </button>
                </div>
              )}
            </div>
          )}

          {(mode === 'signup' || mode === 'recovery') && (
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

          {mode === 'reset' && (
            <p className={`text-[11px] leading-relaxed ${mutedText}`}>
              {lang === 'es'
                ? '¿Reclamaste tu cuenta con un Enlace Mágico u olvidaste tu contraseña? Ingresa tu correo y te enviaremos un enlace para elegir tu contraseña.'
                : 'Claimed your account via Magic Link or forgot your password? Enter your email and we will send you a link to set a new password.'}
            </p>
          )}

          {mode === 'recovery' && (
            <p className={`text-[11px] leading-relaxed ${mutedText}`}>
              {lang === 'es'
                ? 'Elige una contraseña de al menos 6 caracteres. Después podrás iniciar sesión con tu correo y contraseña en cualquier momento.'
                : 'Choose a password of at least 6 characters. Afterwards you can sign in anytime with your Email & Password.'}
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
              disabled={
                submitting || ((mode === 'magic' || mode === 'reset') && magicCooldown > 0)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
            >
              {mode === 'signup' ? (
                <UserPlus className="w-3.5 h-3.5" />
              ) : mode === 'magic' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : mode === 'reset' || mode === 'recovery' ? (
                <KeyRound className="w-3.5 h-3.5" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              {submitting
                ? lang === 'es'
                  ? 'Procesando...'
                  : 'Please wait...'
                : mode === 'recovery'
                  ? lang === 'es'
                    ? 'Guardar Nueva Contraseña'
                    : 'Save New Password'
                  : mode === 'reset'
                    ? magicCooldown > 0
                      ? lang === 'es'
                        ? `Reenviar en ${magicCooldown}s`
                        : `Resend in ${magicCooldown}s`
                      : lang === 'es'
                        ? 'Enviar Enlace'
                        : 'Send Reset Link'
                    : mode === 'signup'
                      ? claimMember
                        ? lang === 'es'
                          ? 'Crear Cuenta y Reclamar'
                          : 'Create Account & Claim'
                        : lang === 'es'
                          ? 'Crear Cuenta'
                          : 'Create Account'
                      : mode === 'magic'
                        ? magicCooldown > 0
                          ? lang === 'es'
                            ? `Reenviar en ${magicCooldown}s`
                            : `Resend in ${magicCooldown}s`
                          : lang === 'es'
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
