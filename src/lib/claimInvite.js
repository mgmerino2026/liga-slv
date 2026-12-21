export function buildBilingualClaimEmailSubject({ leagueName = 'Liga Salvadoreña' } = {}) {
  return `Reclama tu perfil en ${leagueName} | Claim your ${leagueName} profile`;
}

export function buildBilingualClaimMessage({
  gamertag = 'Jugador',
  leagueName = 'Liga Salvadoreña',
  claimUrl = '',
} = {}) {
  const name = String(gamertag || 'Jugador').trim();
  const league = String(leagueName || 'Liga Salvadoreña').trim();
  const url = String(claimUrl || '').trim();

  return [
    `¡Hola ${name}!`,
    '',
    `Has sido invitado a reclamar tu perfil y completar tu registro en ${league}.`,
    'Abre el siguiente enlace e inicia sesión con tu correo electrónico o con un enlace mágico para vincular tu cuenta:',
    url,
    '',
    '──────────────────────────────',
    'English Translation',
    '',
    `Hi ${name},`,
    '',
    `You have been invited to claim your profile and complete your registration in ${league}.`,
    'Open the link below and sign in with your email or a magic sign-in link to connect your account:',
    url,
  ].join('\n');
}

export function buildClaimMailtoUrl({
  email = '',
  gamertag = 'Jugador',
  leagueName = 'Liga Salvadoreña',
  claimUrl = '',
} = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const subject = buildBilingualClaimEmailSubject({ leagueName });
  const body = buildBilingualClaimMessage({ gamertag, leagueName, claimUrl });
  const params = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(cleanEmail)}?${params.toString().replace(/\+/g, '%20')}`;
}

export const SUPABASE_BILINGUAL_EMAIL_TEMPLATES = {
  confirmSignup: {
    id: 'confirmSignup',
    titleEs: 'Confirmar Registro (Confirm Signup)',
    titleEn: 'Confirm Signup (Claim Registration)',
    subject: 'Inicia sesión y reclama tu perfil — Liga Salvadoreña | Sign in & Claim Your Profile',
    html: `<div style="background-color:#020617;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:520px;margin:0 auto;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px 28px;">
    <div style="margin-bottom:20px;">
      <span style="display:inline-block;background:linear-gradient(135deg,#10b981,#0d9488);color:#ffffff;font-weight:900;font-size:14px;padding:8px 12px;border-radius:10px;letter-spacing:0.5px;">LS</span>
      <span style="font-size:18px;font-weight:800;color:#f8fafc;margin-left:10px;vertical-align:middle;">Liga Salvadoreña</span>
    </div>

    <h1 style="margin:0 0 12px;font-size:22px;color:#f8fafc;">Inicia sesión y reclama tu perfil de jugador</h1>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
      Toca el botón de abajo para iniciar sesión de forma segura en <strong>Liga Salvadoreña</strong> y vincular tu cuenta de jugador para programar partidos, subir pruebas de marcadores y seguir tus estadísticas.
    </p>

    <div style="text-align:center;margin:26px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#10b981;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:12px;">
        Confirmar e Iniciar Sesión
      </a>
    </div>

    <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;line-height:1.5;">
      Este enlace de un solo uso vence automáticamente. Si no solicitaste este correo, puedes ignorarlo de forma segura.
    </p>

    <hr style="border:none;border-top:1px solid #1e293b;margin:24px 0;" />

    <p style="margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;">
      English Translation
    </p>
    <h2 style="margin:0 0 10px;font-size:18px;color:#f8fafc;">Sign in &amp; Claim Your Player Profile</h2>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
      Tap the button below to securely sign in to <strong>Liga Salvadoreña</strong> and link your player account so you can schedule matches, upload scoreboard proofs, and track your stats.
    </p>

    <div style="text-align:center;margin:22px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#1e293b;border:1px solid #10b981;color:#34d399;text-decoration:none;font-weight:700;font-size:14px;padding:11px 24px;border-radius:12px;">
        Sign In to Liga Salvadoreña
      </a>
    </div>

    <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;line-height:1.5;">
      This one-time link expires automatically. If you didn't request this email, you can safely ignore it.
    </p>

    <hr style="border:none;border-top:1px solid #1e293b;margin:20px 0;" />
    <p style="margin:0;font-size:11px;color:#64748b;">
      Liga Salvadoreña · <a href="https://www.ligaslv.com" style="color:#34d399;text-decoration:none;">www.ligaslv.com</a>
    </p>
  </div>
</div>`,
  },
  magicLink: {
    id: 'magicLink',
    titleEs: 'Enlace Mágico (Magic Link)',
    titleEn: 'Magic Link Sign-In',
    subject: 'Tu enlace mágico — Liga Salvadoreña | Your Magic Sign-In Link',
    html: `<div style="background-color:#020617;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:520px;margin:0 auto;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px 28px;">
    <div style="margin-bottom:20px;">
      <span style="display:inline-block;background:linear-gradient(135deg,#10b981,#0d9488);color:#ffffff;font-weight:900;font-size:14px;padding:8px 12px;border-radius:10px;letter-spacing:0.5px;">LS</span>
      <span style="font-size:18px;font-weight:800;color:#f8fafc;margin-left:10px;vertical-align:middle;">Liga Salvadoreña</span>
    </div>

    <h1 style="margin:0 0 12px;font-size:22px;color:#f8fafc;">Tu enlace mágico de acceso</h1>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
      Toca el botón de abajo para iniciar sesión de forma segura en <strong>Liga Salvadoreña</strong> y vincular tu perfil de jugador sin necesidad de contraseña.
    </p>

    <div style="text-align:center;margin:26px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#10b981;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:12px;">
        Entrar a Liga Salvadoreña
      </a>
    </div>

    <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;line-height:1.5;">
      Este enlace de un solo uso vence automáticamente. Si no solicitaste este correo, puedes ignorarlo de forma segura.
    </p>

    <hr style="border:none;border-top:1px solid #1e293b;margin:24px 0;" />

    <p style="margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;">
      English Translation
    </p>
    <h2 style="margin:0 0 10px;font-size:18px;color:#f8fafc;">Your Magic Sign-In Link</h2>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
      Tap the button below to securely sign in to <strong>Liga Salvadoreña</strong> and link your player profile with one click—no password needed.
    </p>

    <div style="text-align:center;margin:22px 0;">
      <a href="{{ .ConfirmationURL }}" style="display:inline-block;background-color:#1e293b;border:1px solid #10b981;color:#34d399;text-decoration:none;font-weight:700;font-size:14px;padding:11px 24px;border-radius:12px;">
        Sign In to Liga Salvadoreña
      </a>
    </div>

    <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;line-height:1.5;">
      This one-time link expires automatically. If you didn't request this email, you can safely ignore it.
    </p>

    <hr style="border:none;border-top:1px solid #1e293b;margin:20px 0;" />
    <p style="margin:0;font-size:11px;color:#64748b;">
      Liga Salvadoreña · <a href="https://www.ligaslv.com" style="color:#34d399;text-decoration:none;">www.ligaslv.com</a>
    </p>
  </div>
</div>`,
  },
};
