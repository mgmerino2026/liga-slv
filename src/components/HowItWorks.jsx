import React from 'react';
import { BookOpen } from 'lucide-react';

export function HowItWorks({ lang, isLight, surfaceBg, mutedText }) {
  return (
    <div className="space-y-6">
      <div className={`p-6 rounded-2xl border space-y-4 ${surfaceBg}`}>
        <h2 className="text-lg font-black flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emerald-400" />
          {lang === 'es' ? 'Cómo Funciona y Reglas Oficiales' : 'How It Works & Official Rules'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              step: '01',
              title: lang === 'es' ? 'Revisa tu Partido' : 'Check Your Fixture',
              desc: lang === 'es'
                ? 'Al iniciar sesión, tus Próximos Partidos se filtran automáticamente a tu usuario. Cada jornada (GW) tiene un rival asignado.'
                : 'When you sign in, Upcoming Fixtures automatically filter to your player ID. Each Matchday (GW) shows your scheduled opponent.',
            },
            {
              step: '02',
              title: lang === 'es' ? 'Envía Resultado + Evidencia' : 'Submit Score + Proof',
              desc: lang === 'es'
                ? 'Haz clic en Enviar en tu partido. Los jugadores y la jornada se bloquean automáticamente. Sube una foto, video o enlace de transmisión.'
                : 'Click Submit on your fixture. Home, Away, and Matchday lock automatically. Upload a screenshot, video, or stream link as required proof.',
            },
            {
              step: '03',
              title: lang === 'es' ? 'Verificación de Dos Partes' : 'Two-Party Verification',
              desc: lang === 'es'
                ? 'El partido pasa al historial como Pendiente hasta que el rival o un admin confirme la evidencia. Una vez aprobado, actualiza la tabla.'
                : 'Submitted games move to History as Pending until the opponent or an admin confirms the proof. Once approved, standings update automatically.',
            },
            {
              step: '04',
              title: lang === 'es' ? 'Sistema de Puntos y Desempate' : 'Points System & Tiebreakers',
              desc: lang === 'es'
                ? 'Victoria: +3 pts • Empate: +1 pt • Derrota: 0 pts • Inasistencia (No-Show): -1 pt. El desempate es por GD y luego GF.'
                : 'Win: +3 pts • Draw: +1 pt • Loss: 0 pts • No-Show: -1 pt. Tiebreakers are Goal Difference (GD) followed by Goals For (GF).',
            },
            {
              step: '05',
              title: lang === 'es' ? 'Sin Envíos Duplicados' : 'No Duplicate Submissions',
              desc: lang === 'es'
                ? 'Cada partido solo puede enviarse una vez por jornada. Una vez enviado, desaparece de Próximos Partidos y pasa al Historial.'
                : 'Each fixture can only be submitted once per matchday. Once submitted, it leaves Upcoming Fixtures and moves to Match History.',
            },
            {
              step: '06',
              title: lang === 'es' ? 'Plazos y Penalización por No-Show' : 'Deadlines & No-Show Penalty',
              desc: lang === 'es'
                ? 'Los partidos deben jugarse dentro del plazo de la jornada. Las inasistencias confirmadas reciben una penalización de -1 punto.'
                : 'Matches must be played within the Matchday window. Confirmed no-shows receive a -1 point penalty in the standings.',
            },
            {
              step: '07',
              title: lang === 'es' ? 'Disputas y Revisión de Evidencia' : 'Disputes & Evidence Review',
              desc: lang === 'es'
                ? 'Cualquier jugador puede revisar la foto, video o enlace de un partido. En caso de disputa, un admin revisará la evidencia y decidirá.'
                : 'Any player can view the uploaded screenshot, video, or stream link. If disputed, an admin reviews the proof and makes the final call.',
            },
            {
              step: '08',
              title: lang === 'es' ? 'Juego Limpio y Conducta' : 'Fair Play & Conduct',
              desc: lang === 'es'
                ? 'Respeta a todos los jugadores. Desconexiones intencionales, manipulación de resultados o falta de respeto resultan en sanción.'
                : 'Respect all league members. Intentional disconnects, score tampering, or unsportsmanlike conduct will result in penalties or removal.',
            },
          ].map((item) => (
            <div key={item.step} className={`p-4 rounded-xl border space-y-1.5 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
              <span className="text-[10px] font-black text-emerald-400">RULE {item.step}</span>
              <h4 className="text-sm font-black">{item.title}</h4>
              <p className={`text-xs leading-relaxed ${mutedText}`}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default HowItWorks;
