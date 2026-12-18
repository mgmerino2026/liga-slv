import React from 'react';
import { ExternalLink, FileText, Info, Mail, ShieldCheck, Trophy } from 'lucide-react';

export function AboutView({ league, lang, isLight, surfaceBg, mutedText }) {
  const cardItemClass = `p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
    isLight
      ? 'bg-slate-50 border-slate-200 hover:border-emerald-500/60'
      : 'bg-slate-950/60 border-slate-800 hover:border-emerald-500/50'
  }`;

  return (
    <div className="space-y-4">
      <div className={`p-5 rounded-2xl border space-y-4 ${surfaceBg}`}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shrink-0">
            <Info className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight">
              {lang === 'es' ? `Acerca de ${league?.name || 'Liga Salvadoreña'}` : `About ${league?.name || 'Liga Salvadoreña'}`}
            </h2>
            <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
              {lang === 'es'
                ? 'Liga Salvadoreña es una plataforma comunitaria para organizar torneos de EA Sports FC, tabla de posiciones en vivo, programación de partidos, pruebas de marcador y vitrina de trofeos.'
                : 'Liga Salvadoreña is a community platform for organizing EA Sports FC tournaments, live standings, fixture scheduling, match score proof, and trophy honors.'}
            </p>
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/50 border-slate-800'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-bold">
            <Trophy className="w-4 h-4 text-emerald-400" />
            {league?.name || 'Liga Salvadoreña'} · {league?.season || 'Season'} · {league?.game || 'EA Sports FC'}
          </span>
          <a
            href="mailto:melvin.merino@gmail.com"
            className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-bold"
          >
            <Mail className="w-3.5 h-3.5" />
            melvin.merino@gmail.com
          </a>
        </div>
      </div>

      {/* Legal & Policies Section */}
      <div className={`p-5 rounded-2xl border space-y-3 ${surfaceBg}`}>
        <h3 className="text-sm font-black uppercase tracking-wider text-emerald-400">
          {lang === 'es' ? 'Privacidad y Términos Legales' : 'Privacy & Legal'}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <a href="/privacy" className={cardItemClass}>
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-black text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lang === 'es' ? 'Política de Privacidad' : 'Privacy Policy'}</span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                {lang === 'es'
                  ? 'Consulta qué información recopilamos para el inicio de sesión por correo o enlace mágico, perfiles de jugadores y pruebas de partidos.'
                  : 'Learn what information we collect for email and magic link sign-in, player profiles, and match score proofs.'}
              </p>
              <span className="inline-block pt-1 text-[11px] font-mono text-emerald-400">
                /privacy
              </span>
            </div>
            <ExternalLink className={`w-4 h-4 shrink-0 mt-0.5 ${mutedText}`} />
          </a>

          <a href="/terms" className={cardItemClass}>
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-black text-sm">
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lang === 'es' ? 'Términos de Servicio' : 'Terms of Service'}</span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                {lang === 'es'
                  ? 'Revisa las reglas de uso de cuentas, reclamo de perfiles, juego limpio y moderación de resultados dentro de la liga.'
                  : 'Review account usage rules, profile claiming, fair play guidelines, and league result moderation.'}
              </p>
              <span className="inline-block pt-1 text-[11px] font-mono text-emerald-400">
                /terms
              </span>
            </div>
            <ExternalLink className={`w-4 h-4 shrink-0 mt-0.5 ${mutedText}`} />
          </a>
        </div>

        <p className={`text-[11px] pt-1 ${mutedText}`}>
          {lang === 'es'
            ? 'Liga Salvadoreña es un proyecto comunitario independiente y no está afiliado ni patrocinado por Electronic Arts Inc.'
            : 'Liga Salvadoreña is an independent community league and is not affiliated with or endorsed by Electronic Arts Inc.'}
        </p>
      </div>
    </div>
  );
}

export default AboutView;
