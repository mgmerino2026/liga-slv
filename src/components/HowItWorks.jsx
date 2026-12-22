import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BarChart3,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Image as ImageIcon,
  Settings,
  ShieldAlert,
  Trophy,
  X,
} from 'lucide-react';

const RULES_POSTER_SRC = '/assets/aistudio/Liga_Reglas_c054bd95.jpg';

const OFFICIAL_RULES = [
  {
    num: '01',
    icon: Settings,
    tone: 'sky',
    titleEs: '1. Configuración',
    titleEn: '1. Match Settings',
    bulletsEs: [
      'Plantillas: Online, 5 minutos, velocidad normal, controles cualesquiera, atributos off, serie ida y vuelta (cada uno enviará un juego de local).',
    ],
    bulletsEn: [
      'Squads: Online, 5-minute halves, normal speed, any controls, attributes off, home-and-away series (each player hosts one home match).',
    ],
    noteEs:
      'Nota: En caso de dar error en plantillas online, se jugará en Global 95. Salvo que ambos jugadores manifiesten aceptar jugarlo en personalizada; ya realizado el encuentro no hay ningún tipo de cambios en el resultado.',
    noteEn:
      'Note: If Online Squads encounters an error, play using 95 Overall. Unless both players explicitly agree beforehand to play Custom squads; once the match is played, no result changes will be made.',
  },
  {
    num: '02',
    icon: Trophy,
    tone: 'emerald',
    titleEs: '2. Formato de los Torneos',
    titleEn: '2. Tournament Format',
    bulletsEs: [
      'Liga + Playoffs a excepción de algún torneo de eliminación directa; el tipo de equipos se indicará previamente con la idea de ir variando cada torneo.',
      'Tipo liga: el campeón se definirá por el mayor puntaje, con los siguientes criterios de desempate:',
    ],
    bulletsEn: [
      'League + Playoffs (except for direct knockout tournaments); the eligible team type will be announced beforehand so each tournament stays fresh.',
      'League format: the champion is decided by highest points, using these tiebreakers in order:',
    ],
    orderedSubEs: [
      {
        lead: 'Enfrentamiento directo (Golaverage particular):',
        body: 'Se cuentan los puntos, la diferencia de goles y los goles anotados en los dos partidos que jugaron entre sí en la temporada.',
      },
      {
        lead: 'Diferencia general de goles:',
        body: 'Resta de goles a favor y goles en contra en todos los partidos del campeonato.',
      },
      {
        lead: 'Mayor número de goles a favor:',
        body: 'El equipo que haya marcado más goles en total durante la liga.',
      },
    ],
    orderedSubEn: [
      {
        lead: 'Head-to-head record:',
        body: 'Points, goal difference, and goals scored across the two matches played between both players during the season.',
      },
      {
        lead: 'Overall goal difference (GD):',
        body: 'Total goals scored minus goals conceded across all league matches.',
      },
      {
        lead: 'Most goals scored (GF):',
        body: 'The team that has scored the most total goals during the league.',
      },
    ],
  },
  {
    num: '03',
    icon: CalendarClock,
    tone: 'sky',
    titleEs: '3. Coordinación de Partidos',
    titleEn: '3. Match Coordination',
    bulletsEs: [
      'Si un jugador queda de acuerdo en jugar, debe respetar el horario pactado con máximo 15 minutos de retraso; si no cumple perderá su partido de local y deberá coordinar la vuelta.',
      'Si un jugador indica que está disponible y pacta con un rival, deberá sacar partido de ida y vuelta, avisando previamente a jugar si solo puede sacar la ida. En caso de no indicarlo y solo jugar la ida, el jugador que se retiró deberá apegarse al horario o día que puede el rival y si este partido no logra realizarse, perderá los puntos el jugador que se retiró.',
    ],
    bulletsEn: [
      'Once a match time is agreed upon, players must respect the scheduled kickoff with a maximum 15-minute grace period; failing to show forfeits their home leg and they must reschedule the return leg.',
      'When agreeing to play, both the home and away legs should be played together—unless a player notifies their opponent beforehand that they can only play the first leg. If they leave without prior notice, they must accommodate their opponent’s schedule for the return leg, or forfeit the points if it cannot be played.',
    ],
    noteEs:
      'Nota: Si el juego de vuelta ya no logra realizarse, tendrá los puntos el jugador que estuvo disponible para ambos juegos al momento que pactaron el duelo.',
    noteEn:
      'Note: If the return leg cannot be completed, the points will be awarded to the player who was available for both games when the matchup was agreed.',
  },
  {
    num: '04',
    icon: ClipboardList,
    tone: 'emerald',
    titleEs: '4. Resultados',
    titleEn: '4. Results & Disconnects',
    bulletsEs: [
      'Se debe subir la foto de los resultados, donde aparezcan los ID.',
      'En caso de mal Ping, el jugador tiene 15 minutos de juego para solicitar el reinicio (el resultado que lleven se sumará al juego que terminen).',
      'En caso de perder la conexión se jugará el tiempo restante (enviar comprobante) con 10 minutos adicionales; se sumará el resultado que tuvieron previo a la desconexión.',
      'En caso de abandonar por mal resultado se sumará 1 gol por cada 10 minutos faltantes.',
    ],
    bulletsEn: [
      'A photo of the final match result showing both players’ IDs must be uploaded as proof.',
      'In case of poor ping/lag, a player has the first 15 in-game minutes to request a restart (any existing score carries over and is added to the restarted match).',
      'If a disconnection occurs, play the remaining match time plus 10 additional in-game minutes (proof required); the score prior to the disconnect is added to the final result.',
      'If a player quits due to a bad scoreline, 1 extra goal is awarded to the opponent for every 10 in-game minutes remaining.',
    ],
  },
  {
    num: '05',
    icon: BarChart3,
    tone: 'sky',
    titleEs: '5. Clasificación y Playoffs (Top 6)',
    titleEn: '5. Standings & Top-6 Playoffs',
    bulletsEs: [
      'En formato Liga + Playoffs clasifican los 6 mejores de la tabla: #1 y #2 reciben pase directo (BYE) a Semifinales, mientras #3 vs #6 y #4 vs #5 disputan la ronda directa de Play-In.',
      'Semifinales en Llave Fija (por defecto): #1 enfrenta al ganador de #4 vs #5, y #2 enfrenta al ganador de #3 vs #6. Opcionalmente el administrador puede activar Re-Siembrado (#1 vs peor sembrado restante y #2 vs mejor sembrado restante).',
      'Para Playoffs el pase de ronda es por marcador global; no cuenta gol de visita.',
      'El equipo con mejor posición (sembrado más alto) cierra la serie de local en la vuelta; en caso de empate global o tercer juego decisivo, será local.',
      'Para Liga regular, será campeón el de mayor puntaje (ver criterios de desempate en el punto 2).',
    ],
    bulletsEn: [
      'In League + Playoffs format, the Top 6 qualify: #1 and #2 earn a direct Bye to the Semifinals, while #3 vs #6 and #4 vs #5 compete in the Play-In round.',
      'Fixed Semifinals (default): #1 plays Winner(#4 vs #5), and #2 plays Winner(#3 vs #6). Admins can optionally enable Re-Seeded Semifinals (#1 plays lowest remaining seed; #2 plays highest remaining seed).',
      'Playoff rounds advance on aggregate score; away goals do not count as a tiebreaker.',
      'The higher-seeded player hosts the return leg (Leg 2); if a decisive 3rd match is needed, the higher seed hosts.',
      'In pure League format, the player with the most points wins the championship (see tiebreakers in Section 2).',
    ],
  },
  {
    num: '06',
    icon: ShieldAlert,
    tone: 'amber',
    titleEs: '6. Penalizaciones',
    titleEn: '6. Penalties & Fair Play',
    bulletsEs: [
      'Jugador que haga tiempo con portero o en su área por 10 min de juego consecutivos será sancionado con un gol (enviar video como prueba).',
      'Jugador que genere 3 toques con el portero en la misma jugada recibirá un gol en contra o un adicional de jugar un tiempo (dependerá de administración).',
      'Equipos inactivos en los primeros 5 días (gente que solo lleva dos partidos o 0) se darán los puntos a todos.',
      'Se pedirá un mínimo de partidos por plaza (cumplir con la mitad de juegos para la mitad de la fecha de cierre); de no cumplirse se les entregarán los puntos a todos los rivales por igual, sin importar si habían perdido puntos con este jugador.',
      'Se restará un punto de tabla final por cada rival con el que no se realizaron los partidos.',
    ],
    bulletsEn: [
      'Time-wasting with the goalkeeper or inside your own penalty box for 10 consecutive in-game minutes is penalized with 1 goal against (video proof required).',
      'Making 3 passes/touches back to the goalkeeper in the same play results in 1 goal against or an extra half played (at admin discretion).',
      'Players inactive during the first 5 days (only 0–2 games played) will have points awarded to all opponents.',
      'A minimum activity pace is required (at least half of your matches completed by the midpoint deadline); failing to meet it awards points equally to all opponents, even those who previously dropped points against that player.',
      '1 point is deducted from the final standings for each opponent whose matches were not played.',
    ],
  },
  {
    num: '07',
    icon: AlertTriangle,
    tone: 'amber',
    titleEs: '7. Puntos en la Mesa o por Default',
    titleEn: '7. Default / Forfeit Points',
    bulletsEs: [
      'Debe haberse buscado al rival por mensaje privado y que no diera solución ni propusiera un día (solo se tomará en cuenta si fue 24 horas antes del cierre y de forma privada).',
      'Solo se entregarán 4 puntos por default, para fomentar siempre jugar los partidos y no sumar 6 puntos sin jugar.',
      'Mínimo de partidos para clasificar a playoffs: superar el 50% de los juegos totales. Si alguien tiene menos partidos y está en zona de clasificación, no entrará a playoffs.',
      'Para equipos que no superen el 50% de partidos jugados, se darán los puntos a todos por igual.',
    ],
    bulletsEn: [
      'To claim default points, you must have contacted your opponent via private message at least 24 hours before the deadline without receiving a solution or proposed match day.',
      'Only 4 points are awarded for a default (rather than 6) to encourage actually playing matches.',
      'Playoff eligibility minimum: you must complete over 50% of total league games. Any player below 50% cannot enter playoffs even if sitting in a qualification spot.',
      'For players who finish below 50% of matches played, points are distributed equally to all opponents.',
    ],
  },
  {
    num: '08',
    icon: Ban,
    tone: 'rose',
    titleEs: '8. Ofensas a Rivales',
    titleEn: '8. Respect & Conduct',
    bulletsEs: [
      'Por favor guardar el respeto y el límite en las bromas.',
      'No ofender a familiares de los compañeros.',
      'Respetar a compañeros que no se den a la broma.',
      'Evitar o reducir el envío de contenido de índole sexual al grupo, en especial una foto de un señor que muestre el pellejo.',
    ],
    bulletsEn: [
      'Keep banter respectful and within reasonable limits.',
      'Never insult or offend league members’ family members.',
      'Respect players who prefer not to participate in banter.',
      'Avoid sending sexual or explicit content to the group chat.',
    ],
  },
];

export function HowItWorks({ lang, isLight, surfaceBg, mutedText }) {
  const [posterOpen, setPosterOpen] = useState(false);

  const iconToneClass = (tone) => {
    if (tone === 'amber') {
      return isLight
        ? 'bg-amber-100 text-amber-700'
        : 'bg-amber-500/15 text-amber-400';
    }
    if (tone === 'rose') {
      return isLight
        ? 'bg-rose-100 text-rose-700'
        : 'bg-rose-500/15 text-rose-400';
    }
    if (tone === 'sky') {
      return isLight
        ? 'bg-sky-100 text-sky-700'
        : 'bg-sky-500/15 text-sky-400';
    }
    return isLight
      ? 'bg-emerald-100 text-emerald-700'
      : 'bg-emerald-500/15 text-emerald-400';
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${surfaceBg}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p
              className={`text-[11px] font-black uppercase tracking-wider ${
                isLight ? 'text-emerald-700' : 'text-emerald-400'
              }`}
            >
              {lang === 'es'
                ? 'Primera y Segunda División · FC27 (Amistosos Online)'
                : 'First & Second Division · FC27 (Online Friendlies)'}
            </p>
            <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                {lang === 'es'
                  ? 'Reglamento Oficial — Liga Salvadoreña'
                  : 'Official Rules — Liga Salvadoreña'}
              </span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
              isLight
                ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                : 'border-slate-700 bg-slate-950/70 hover:bg-slate-800 text-slate-100'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {lang === 'es' ? 'Ver Afiche Oficial' : 'View Official Rules Graphic'}
            </span>
          </button>
        </div>

        {/* All 8 Official Rule Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {OFFICIAL_RULES.map((rule) => {
            const Icon = rule.icon;
            const bullets = lang === 'es' ? rule.bulletsEs : rule.bulletsEn;
            const orderedSub = lang === 'es' ? rule.orderedSubEs : rule.orderedSubEn;
            const note = lang === 'es' ? rule.noteEs : rule.noteEn;

            return (
              <section
                key={rule.num}
                className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                  isLight
                    ? 'bg-slate-50/80 border-slate-200'
                    : 'bg-slate-950/55 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconToneClass(
                      rule.tone
                    )}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-black tracking-tight">
                    {lang === 'es' ? rule.titleEs : rule.titleEn}
                  </h3>
                </div>

                <ul className="space-y-2 text-xs leading-relaxed">
                  {bullets.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                          rule.tone === 'amber'
                            ? 'bg-amber-400'
                            : rule.tone === 'rose'
                              ? 'bg-rose-400'
                              : rule.tone === 'sky'
                                ? 'bg-sky-400'
                                : 'bg-emerald-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className={mutedText}>{line}</span>
                    </li>
                  ))}
                </ul>

                {orderedSub && (
                  <ol className="space-y-2 pt-1">
                    {orderedSub.map((item, idx) => (
                      <li
                        key={idx}
                        className={`p-2.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                          isLight
                            ? 'bg-white border-slate-200'
                            : 'bg-slate-900/70 border-slate-800/80'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums ${
                            isLight
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-sky-500/20 text-sky-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <p className={mutedText}>
                          <strong className={isLight ? 'text-slate-900' : 'text-slate-100'}>
                            {item.lead}
                          </strong>{' '}
                          {item.body}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}

                {note && (
                  <div
                    className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                      isLight
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p>{note}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Official Poster Preview & Sportsmanship Motto */}
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
            isLight
              ? 'bg-slate-50 border-slate-200'
              : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-sm font-black tracking-tight">
              {lang === 'es'
                ? 'Juega con Respeto · FC27'
                : 'Play with Respect · FC27'}
            </p>
            <p className={`text-xs ${mutedText}`}>
              {lang === 'es'
                ? 'Grandes Partidos, Mejores Amigos — Toca el afiche oficial para ampliarlo.'
                : 'Great Matches, Better Friends — Click the official graphic to view full size.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            className="group relative rounded-xl overflow-hidden border border-slate-700/60 shrink-0 focus:outline-none"
          >
            <img
              src={RULES_POSTER_SRC}
              alt={
                lang === 'es'
                  ? 'Afiche del Reglamento Oficial Liga Salvadoreña FC27'
                  : 'Liga Salvadoreña FC27 Official Rules Poster'
              }
              className="w-36 h-24 object-cover group-hover:scale-105 transition-transform duration-200"
            />
          </button>
        </div>
      </div>

      {/* Fullscreen Official Rules Graphic Modal */}
      {posterOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPosterOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-2 pb-2 text-white">
              <span className="text-xs font-bold">
                {lang === 'es'
                  ? 'Reglamento Oficial — Liga Salvadoreña FC27'
                  : 'Official Rules — Liga Salvadoreña FC27'}
              </span>
              <button
                type="button"
                onClick={() => setPosterOpen(false)}
                aria-label={lang === 'es' ? 'Cerrar' : 'Close'}
                className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-auto max-h-[85vh] rounded-2xl border border-slate-700 bg-slate-950">
              <img
                src={RULES_POSTER_SRC}
                alt={
                  lang === 'es'
                    ? 'Reglamento Liga Salvadoreña FC27'
                    : 'Liga Salvadoreña FC27 Official Rules'
                }
                className="w-full h-auto block"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HowItWorks;
