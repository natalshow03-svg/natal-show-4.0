import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Gift,
  Heart,
  HelpCircle,
  Sparkles,
  Timer,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import {
  computeGlobalRanking,
  getAttractionMeta,
  getScoreAttractionLabel,
  isPresenterParticipant,
} from '../../config/attractions';
import { normalizePontinhos } from '../../data/pontinhosWords';
import { QUIZ_QUESTIONS } from '../../data/quizQuestions';
import type {
  AllShowStates,
  Participant,
  ScoreRecord,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';
import { AttractionVisual, WAITING_SCREEN_IMAGE } from '../common/AttractionVisual';
import { formatBombTimer } from '../admin/BombRelogioAdmin';

interface TvScreenProps {
  participants: Participant[];
  scores: ScoreRecord[];
  showStates: AllShowStates;
  danceNow: number;
  bombNow: number;
  quizNow: number;
}

function getDeadlineMs(deadline: unknown): number {
  if (!deadline) return 0;
  if (typeof deadline === 'number') return deadline;
  if (deadline instanceof Date) return deadline.getTime();
  if (typeof (deadline as { toMillis?: () => number }).toMillis === 'function') {
    return (deadline as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const TvScreen: React.FC<TvScreenProps> = ({
  participants,
  scores,
  showStates,
  danceNow,
  bombNow,
  quizNow,
}) => {
  const [carouselIdx, setCarouselIdx] = useState(0);

  const liveAttraction = showStates.liveControl.attraction;
  const tvView = showStates.liveControl.view;
  const meta = getAttractionMeta(liveAttraction);

  const ranking = useMemo(
    () => computeGlobalRanking(participants, scores),
    [participants, scores]
  );

  const confirmedScores = useMemo(
    () =>
      scores
        .filter((s) => s.confirmed === true)
        .slice(-24)
        .reverse(),
    [scores]
  );

  const activeParticipants = useMemo(
    () => participants.filter((p) => p.active !== false),
    [participants]
  );

  useEffect(() => {
    if (tvView !== 'participants' || activeParticipants.length <= 1) return;
    const timer = window.setInterval(() => {
      setCarouselIdx((prev) => (prev + 1) % activeParticipants.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [tvView, activeParticipants.length]);

  if (tvView === 'off') {
    return (
      <div className="min-h-screen w-full bg-[#051613] relative overflow-hidden flex items-center justify-center">
        <img
          src={WAITING_SCREEN_IMAGE}
          alt="Natal Show 2026 — A 1ª Gincana em Família"
          className="w-full h-screen object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#051613] via-[#051613]/75 to-transparent px-8 pb-10 pt-24 text-center">
          <p className="text-xs md:text-sm uppercase tracking-[0.34em] text-[#f0d58b] font-bold">
            24 de Dezembro de 2026 · A Noite é Nossa
          </p>
          <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6] mt-2">
            NATAL SHOW <span className="text-[#d8b45a]">2026</span>
          </h1>
          <p className="text-base md:text-xl text-[#c8d4ce] mt-2">
            A 1ª Gincana em Família
          </p>
        </div>
      </div>
    );
  }

  const portalUrl = `${window.location.origin}${window.location.pathname}?participar=1`;

  return (
    <div className="min-h-screen stage-backdrop flex flex-col text-[#f7f2e6]">
      {/* TV Stage Header */}
      <header className="border-b border-[#d8b45a]/25 bg-[#051613]/90 px-6 md:px-12 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="font-display text-xl md:text-2xl font-bold tracking-wide text-[#f7f2e6] whitespace-nowrap">
            NATAL SHOW <span className="text-[#d8b45a]">2026</span>
          </span>
          <span className="hidden sm:inline text-xs uppercase tracking-[0.26em] text-[#9fb1aa]">
            · A Noite é Nossa
          </span>
        </div>

        {meta && (
          <div className="text-right min-w-0">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#d8b45a] font-bold">
              Atração {meta.orderLabel}
            </p>
            <p className="font-display text-lg md:text-2xl font-bold text-[#f7f2e6] truncate">
              {meta.name}
            </p>
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 md:px-12 py-6 md:py-8 flex flex-col justify-center">
        {/* VIEW: PRESENTATION */}
        {tvView === 'presentation' && (
          <AttractionVisual attractionId={liveAttraction} />
        )}

        {/* VIEW: RULES */}
        {tvView === 'rules' && (
          <section className="surface-card rounded-3xl p-8 md:p-12 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
                  Regulamento Oficial · Atração {meta?.orderLabel || '00'}
                </p>
                <h1 className="font-display text-4xl md:text-5xl font-bold text-[#f7f2e6] mt-2">
                  {meta?.name || 'Natal Show 2026'}
                </h1>
                {meta?.subtitle && (
                  <p className="text-lg md:text-xl text-[#c8d4ce] mt-2">
                    {meta.subtitle}
                  </p>
                )}
              </div>
              {meta?.maxPointsNote && (
                <div className="inset-card rounded-xl px-5 py-3 text-sm font-bold text-[#f0d58b] shrink-0">
                  {meta.maxPointsNote}
                </div>
              )}
            </div>

            <ol className="space-y-4">
              {(meta?.rules || ['Aguardando início da atração.']).map((rule, idx) => (
                <li
                  key={idx}
                  className="inset-card rounded-2xl p-5 flex items-start gap-4 text-lg md:text-2xl leading-relaxed text-[#f7f2e6]"
                >
                  <span className="font-mono-code tabular-nums text-xl md:text-2xl font-bold text-[#d8b45a] shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* VIEW: PARTICIPANTS */}
        {tvView === 'participants' && (
          <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
            <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
              Elenco da Noite · {activeParticipants.length} Participante(s)
            </p>
            {activeParticipants.length === 0 ? (
              <p className="text-xl text-[#b6c4be]">
                Nenhum participante cadastrado até o momento.
              </p>
            ) : (
              (() => {
                const safeIdx = carouselIdx % activeParticipants.length;
                const person = activeParticipants[safeIdx];
                const presenter = isPresenterParticipant(person);
                return (
                  <div className="space-y-6">
                    <div className="flex justify-center">
                      <Avatar
                        name={person.name}
                        photoUrl={person.photoUrl}
                        sizeClass="w-40 h-40 md:w-52 md:h-52"
                        textSizeClass="text-5xl md:text-6xl"
                      />
                    </div>
                    <div>
                      <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                        {person.name}
                      </h1>
                      <p className="text-base md:text-xl uppercase tracking-[0.22em] text-[#f0d58b] font-semibold mt-2">
                        {presenter
                          ? 'Apresentador Oficial · Fora dos Sorteios'
                          : 'Competidor Oficial · Natal Show 2026'}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                      {activeParticipants.map((p, idx) => (
                        <span
                          key={p.id}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            idx === safeIdx
                              ? 'bg-[#d8b45a] text-[#051613] font-bold'
                              : 'bg-white/5 text-[#9fb1aa]'
                          }`}
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()
            )}
          </section>
        )}

        {/* VIEW: SCORES */}
        {tvView === 'scores' && (
          <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Transparência Ao Vivo
                </p>
                <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                  Últimas Pontuações Confirmadas
                </h1>
              </div>
              <CheckCircle2 className="w-9 h-9 text-[#48c78e]" />
            </div>

            {confirmedScores.length === 0 ? (
              <p className="text-xl text-[#b6c4be] py-12 text-center">
                Nenhuma pontuação foi confirmada até o momento.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {confirmedScores.slice(0, 12).map((s) => (
                  <div
                    key={s.id}
                    className="inset-card rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-lg text-[#f7f2e6] truncate">
                        {s.participantName}
                      </p>
                      <p className="text-xs uppercase tracking-wider text-[#b6c4be]">
                        {getScoreAttractionLabel(s.attraction)}
                      </p>
                    </div>
                    <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b] shrink-0">
                      +{Number(s.points || 0)} pts
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* VIEW: RANKING */}
        {tvView === 'ranking' && (
          <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Classificação Geral · Empates Preservados
                </p>
                <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                  Ranking Oficial ({ranking.length})
                </h1>
              </div>
              <Trophy className="w-10 h-10 text-[#d8b45a]" />
            </div>

            {ranking.length === 0 ? (
              <p className="text-xl text-[#b6c4be] py-12 text-center">
                Aguardando cadastro dos participantes competitivos.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ranking.map((person) => {
                  const isTop = person.rank <= 3 && person.points > 0;
                  return (
                    <div
                      key={person.id}
                      className={`rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4 border ${
                        isTop
                          ? 'bg-[#d8b45a]/15 border-[#d8b45a]/55'
                          : 'inset-card'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="font-mono-code tabular-nums text-xl font-bold text-[#d8b45a] w-10 shrink-0">
                          {String(person.rank).padStart(2, '0')}º
                        </span>
                        <Avatar
                          name={person.name}
                          photoUrl={person.photoUrl}
                          sizeClass="w-12 h-12"
                          textSizeClass="text-base"
                        />
                        <span className="font-display text-xl font-bold text-[#f7f2e6] truncate">
                          {person.name}
                        </span>
                      </div>
                      <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b] shrink-0">
                        {person.points} pts
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW: PROOF */}
        {tvView === 'proof' && (
          <>
            {liveAttraction === 'none' && (
              <AttractionVisual attractionId="none" />
            )}

            {/* 01 · KARAOKÊ */}
            {liveAttraction === 'karaoke' && (
              <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
                <p className="text-xs md:text-sm uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Atração 01 · Karaokê Show
                </p>
                {showStates.karaoke.currentParticipantName ? (
                  <>
                    <div className="flex justify-center">
                      <Avatar
                        name={showStates.karaoke.currentParticipantName}
                        photoUrl={showStates.karaoke.currentParticipantPhoto}
                        sizeClass="w-36 h-36 md:w-44 md:h-44"
                        textSizeClass="text-5xl"
                      />
                    </div>
                    <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                      {showStates.karaoke.currentParticipantName}
                    </h1>
                    {showStates.karaoke.skipped ? (
                      <p className="text-2xl font-bold text-[#b6c4be]">
                        Apresentação encerrada sem placas registradas
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                        <div className="inset-card rounded-2xl p-5">
                          <p className="text-xs uppercase tracking-widest text-[#b6c4be]">
                            Placas 5 pts
                          </p>
                          <strong className="font-mono-code tabular-nums text-4xl text-[#f0d58b]">
                            {showStates.karaoke.votes5}
                          </strong>
                        </div>
                        <div className="inset-card rounded-2xl p-5">
                          <p className="text-xs uppercase tracking-widest text-[#b6c4be]">
                            Placas 1 pt
                          </p>
                          <strong className="font-mono-code tabular-nums text-4xl text-[#f0d58b]">
                            {showStates.karaoke.votes1}
                          </strong>
                        </div>
                        <div className="rounded-2xl border border-[#d8b45a]/50 bg-[#d8b45a]/15 p-5">
                          <p className="text-xs uppercase tracking-widest text-[#f0d58b] font-bold">
                            Total
                          </p>
                          <strong className="font-mono-code tabular-nums text-4xl text-[#f7f2e6]">
                            {showStates.karaoke.votes5 * 5 + showStates.karaoke.votes1} pts
                          </strong>
                        </div>
                      </div>
                    )}
                    <p className="text-base md:text-lg font-semibold text-[#48c78e]">
                      {showStates.karaoke.confirmed
                        ? 'Pontuação confirmada no ranking!'
                        : showStates.karaoke.votingOpen
                          ? 'Votação da plateia aberta!'
                          : 'Aguardando apresentação musical'}
                    </p>
                  </>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12">
                    Aguardando sorteio do próximo cantor da família...
                  </p>
                )}
              </section>
            )}

            {/* 02 · CONTINUE CANTANDO */}
            {liveAttraction === 'continue' && (
              <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
                <p className="text-xs md:text-sm uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Atração 02 · Continue Cantando (3 músicas · 3 pts cada)
                </p>
                {showStates.continueGame.currentParticipantName ? (
                  <>
                    <div className="flex justify-center">
                      <Avatar
                        name={showStates.continueGame.currentParticipantName}
                        photoUrl={showStates.continueGame.currentParticipantPhoto}
                        sizeClass="w-32 h-32 md:w-40 md:h-40"
                        textSizeClass="text-4xl"
                      />
                    </div>
                    <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                      {showStates.continueGame.currentParticipantName}
                    </h1>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                      {(showStates.continueGame.songs || []).map((song, idx) => (
                        <div
                          key={idx}
                          className={`rounded-2xl p-6 border ${
                            song.result === 'correct'
                              ? 'bg-[#48c78e]/15 border-[#48c78e]/50 text-[#9bf0c9]'
                              : song.result === 'wrong'
                                ? 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
                                : 'inset-card text-[#b6c4be]'
                          }`}
                        >
                          <p className="text-xs uppercase tracking-widest font-bold">
                            Música {idx + 1}
                          </p>
                          <p className="font-display text-2xl font-bold mt-2">
                            {song.result === 'correct'
                              ? 'Acertou (+3)'
                              : song.result === 'wrong'
                                ? 'Errou (0)'
                                : 'Aguardando'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="text-3xl font-mono-code tabular-nums font-bold text-[#f0d58b]">
                      Total:{' '}
                      {(showStates.continueGame.songs || []).filter((s) => s.result === 'correct')
                        .length * 3}{' '}
                      pts
                    </div>
                  </>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12">
                    Aguardando sorteio do participante...
                  </p>
                )}
              </section>
            )}

            {/* 03 · DANÇA CONGELANTE */}
            {liveAttraction === 'dance' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div>
                    <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                      Atração 03 · Dança Congelante · Rodada {showStates.danceGame.round}
                    </p>
                    <h1 className="font-display text-3xl md:text-5xl font-bold text-[#f7f2e6]">
                      A música para. Quem se mexer sai!
                    </h1>
                  </div>
                  {showStates.danceGame.status === 'active' && (
                    <div className="inset-card rounded-2xl px-6 py-3 text-center">
                      <p className="text-[11px] uppercase tracking-widest text-[#d8b45a] font-bold">
                        Cronômetro
                      </p>
                      <strong className="font-mono-code tabular-nums text-3xl md:text-4xl text-[#f0d58b]">
                        {showStates.danceGame.endsAt
                          ? (() => {
                              const rem = Math.max(
                                0,
                                Math.ceil(
                                  (Number(showStates.danceGame.endsAt) - danceNow) / 1000
                                )
                              );
                              return `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(
                                rem % 60
                              ).padStart(2, '0')}`;
                            })()
                          : '01:30'}
                      </strong>
                    </div>
                  )}
                </div>

                {showStates.danceGame.status === 'idle' ? (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12 text-center">
                    Aguardando sorteio do quarteto da pista!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {(showStates.danceGame.contestants || []).map((person) => (
                      <div
                        key={person.id}
                        className={`rounded-2xl p-6 text-center space-y-4 border ${
                          person.eliminated
                            ? 'bg-[#a62c38]/15 border-[#a62c38]/40 opacity-60'
                            : 'inset-card border-[#d8b45a]/35'
                        }`}
                      >
                        <div className="flex justify-center">
                          <Avatar
                            name={person.name}
                            photoUrl={person.photoUrl}
                            sizeClass="w-24 h-24"
                            textSizeClass="text-2xl"
                          />
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[#f7f2e6]">
                          {person.name}
                        </h3>
                        <p
                          className={`text-xs uppercase tracking-widest font-bold ${
                            person.eliminated
                              ? 'text-[#ffb3ba]'
                              : showStates.danceGame.status === 'selection'
                                ? person.accepted
                                  ? 'text-[#48c78e]'
                                  : 'text-[#f0d58b]'
                                : 'text-[#48c78e]'
                          }`}
                        >
                          {person.eliminated
                            ? 'Eliminado'
                            : showStates.danceGame.status === 'selection'
                              ? person.accepted
                                ? 'Confirmado'
                                : 'Aguardando aceite'
                              : 'Na disputa'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {showStates.danceGame.status === 'completed' && (
                  <div className="rounded-2xl border border-[#d8b45a]/50 bg-[#d8b45a]/15 p-6 text-center">
                    <p className="font-display text-3xl font-bold text-[#f0d58b]">
                      {showStates.danceGame.noWinner
                        ? 'Rodada encerrada sem vencedor'
                        : `Vencedor(es): ${(
                            showStates.danceGame.winnerNames || [
                              showStates.danceGame.winnerName,
                            ]
                          ).join(' · ')} (+5 pts cada)`}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* 04 · QUIZ DE CONHECIMENTOS */}
            {liveAttraction === 'quiz' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
                {showStates.quizGame.phase === 'idle' && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center py-4">
                    <div className="md:col-span-5 flex flex-col items-center gap-4">
                      <div className="bg-white p-4 rounded-2xl shadow-xl">
                        <QRCodeSVG value={portalUrl} size={220} />
                      </div>
                      <span className="text-sm font-bold text-[#f0d58b]">
                        Escaneie no celular com seu PIN pessoal
                      </span>
                    </div>
                    <div className="md:col-span-7 space-y-4">
                      <p className="text-xs uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
                        Atração 04 · Quiz de Conhecimentos
                      </p>
                      <h1 className="font-display text-4xl md:text-5xl font-bold text-[#f7f2e6]">
                        Conectem seus celulares!
                      </h1>
                      <p className="text-lg text-[#c8d4ce] leading-relaxed">
                        Cada participante entra com sua conta Google e o PIN individual fornecido pelo administrador. São {QUIZ_QUESTIONS.length} perguntas com 10 segundos para responder.
                      </p>
                    </div>
                  </div>
                )}

                {['waiting', 'answering', 'revealed'].includes(showStates.quizGame.phase) && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                          Atração 04 · Quiz de Conhecimentos
                        </p>
                        <h2 className="font-display text-2xl md:text-3xl font-bold text-[#f7f2e6]">
                          Pergunta {showStates.quizGame.questionNumber} de {QUIZ_QUESTIONS.length}
                        </h2>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="inset-card rounded-2xl px-5 py-2.5 text-center">
                          {showStates.quizGame.phase === 'answering' ? (
                            (() => {
                              const dl = getDeadlineMs(showStates.quizGame.deadline);
                              const sec =
                                dl > 0 ? Math.max(0, Math.ceil((dl - quizNow) / 1000)) : 0;
                              return (
                                <strong
                                  className={`font-mono-code tabular-nums text-3xl md:text-4xl ${
                                    sec <= 3 && sec > 0 ? 'text-[#ffb3ba]' : 'text-[#f0d58b]'
                                  }`}
                                >
                                  {sec > 0 ? `${sec}s` : 'Tempo encerrado'}
                                </strong>
                              );
                            })()
                          ) : (
                            <span className="text-sm font-bold text-[#48c78e]">
                              Aguardando cronômetro
                            </span>
                          )}
                        </div>
                        <div className="hidden sm:block bg-white p-1.5 rounded-xl">
                          <QRCodeSVG value={portalUrl} size={64} />
                        </div>
                      </div>
                    </div>

                    <h1 className="font-display text-3xl md:text-5xl font-bold text-[#f7f2e6] leading-snug">
                      {showStates.quizGame.question}
                    </h1>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(showStates.quizGame.options || []).map((opt, idx) => (
                        <div
                          key={idx}
                          className="inset-card rounded-2xl p-5 flex items-center gap-4 text-xl md:text-2xl text-[#f7f2e6]"
                        >
                          <span className="w-10 h-10 rounded-xl bg-[#d8b45a]/20 border border-[#d8b45a]/45 flex items-center justify-center font-mono-code font-bold text-[#f0d58b] shrink-0">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs uppercase tracking-[0.2em] text-[#9fb1aa] text-center">
                      Respostas e pontuações permanecem sigilosas até o fim das 30 perguntas
                    </p>
                  </div>
                )}

                {showStates.quizGame.phase === 'finished' && (
                  <div className="space-y-6">
                    <div className="border-b border-white/10 pb-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-[0.26em] text-[#48c78e] font-bold">
                          Apuração Final do Quiz
                        </p>
                        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                          Resultado Oficial & Gabarito
                        </h1>
                      </div>
                      <HelpCircle className="w-9 h-9 text-[#d8b45a]" />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-6 space-y-2">
                        <h3 className="text-xs uppercase tracking-[0.2em] text-[#d8b45a] font-bold mb-2">
                          Pontuação no Quiz
                        </h3>
                        {(showStates.quizGame.results || []).map((r, idx) => (
                          <div
                            key={r.participantId}
                            className="inset-card rounded-xl px-4 py-2.5 flex items-center justify-between text-base"
                          >
                            <span>
                              <strong className="font-mono-code text-[#d8b45a] mr-2">
                                {String(idx + 1).padStart(2, '0')}.
                              </strong>
                              {r.participantName} ({r.correctAnswers} acertos)
                            </span>
                            <strong className="font-mono-code tabular-nums text-[#f0d58b]">
                              {r.points} pts
                            </strong>
                          </div>
                        ))}
                      </div>

                      <div className="lg:col-span-6 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                        <h3 className="text-xs uppercase tracking-[0.2em] text-[#d8b45a] font-bold mb-2">
                          Gabarito Oficial (30 Perguntas)
                        </h3>
                        {(showStates.quizGame.answerKey || []).map((item) => (
                          <div
                            key={item.questionNumber}
                            className="inset-card rounded-xl px-4 py-2.5 text-sm"
                          >
                            <p className="text-[#c8d4ce] font-semibold">
                              {item.questionNumber}. {item.question}
                            </p>
                            <p className="text-[#48c78e] font-bold mt-0.5">
                              {String.fromCharCode(65 + item.correctIndex)} · {item.correctAnswer}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 05 · CAIXA MISTERIOSA */}
            {liveAttraction === 'mystery' && (
              <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
                <p className="text-xs md:text-sm uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Atração 05 · Caixa Misteriosa (3 objetos · 5 pts cada)
                </p>
                {showStates.mysteryGame.currentParticipantName ? (
                  <>
                    <div className="flex justify-center">
                      <Avatar
                        name={showStates.mysteryGame.currentParticipantName}
                        photoUrl={showStates.mysteryGame.currentParticipantPhoto}
                        sizeClass="w-32 h-32 md:w-40 md:h-40"
                        textSizeClass="text-4xl"
                      />
                    </div>
                    <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                      {showStates.mysteryGame.currentParticipantName}
                    </h1>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                      {(showStates.mysteryGame.objects || []).map((obj, idx) => (
                        <div
                          key={idx}
                          className={`rounded-2xl p-6 border ${
                            obj.result === 'correct'
                              ? 'bg-[#48c78e]/15 border-[#48c78e]/50 text-[#9bf0c9]'
                              : obj.result === 'wrong'
                                ? 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
                                : 'inset-card text-[#b6c4be]'
                          }`}
                        >
                          <p className="text-xs uppercase tracking-widest font-bold">
                            Objeto {idx + 1}
                          </p>
                          <p className="font-display text-2xl font-bold mt-2">
                            {obj.result === 'correct'
                              ? 'Acertou (+5)'
                              : obj.result === 'wrong'
                                ? 'Errou (0)'
                                : 'Em mistério'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="text-3xl font-mono-code tabular-nums font-bold text-[#f0d58b]">
                      Total:{' '}
                      {(showStates.mysteryGame.objects || []).filter(
                        (o) => o.result === 'correct'
                      ).length * 5}{' '}
                      pts
                    </div>
                  </>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12">
                    Aguardando sorteio do próximo participante...
                  </p>
                )}
              </section>
            )}

            {/* 06 · JOGO DOS PONTINHOS */}
            {liveAttraction === 'pontinhos' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-4">
                    {showStates.pontinhosGame.currentParticipantName && (
                      <Avatar
                        name={showStates.pontinhosGame.currentParticipantName}
                        photoUrl={showStates.pontinhosGame.currentParticipantPhoto}
                        sizeClass="w-16 h-16"
                        textSizeClass="text-2xl"
                      />
                    )}
                    <div>
                      <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                        Atração 06 · Jogo dos Pontinhos
                      </p>
                      <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                        {showStates.pontinhosGame.currentParticipantName || 'Aguardando sorteio'}
                      </h1>
                    </div>
                  </div>
                  {showStates.pontinhosGame.status === 'active' && (
                    <div className="flex gap-3">
                      <div className="inset-card rounded-2xl px-5 py-2.5 text-center">
                        <p className="text-[11px] uppercase tracking-wider text-[#b6c4be]">
                          Pontos do jogador
                        </p>
                        <strong className="font-mono-code tabular-nums text-2xl text-[#48c78e]">
                          {Number(
                            showStates.pontinhosGame.participantPoints?.[
                              showStates.pontinhosGame.currentParticipantId || ''
                            ] || 0
                          )}{' '}
                          pts
                        </strong>
                      </div>
                      <div className="rounded-2xl border border-[#d8b45a]/45 bg-[#d8b45a]/15 px-5 py-2.5 text-center">
                        <p className="text-[11px] uppercase tracking-wider text-[#f0d58b]">
                          Palavra vale
                        </p>
                        <strong className="font-mono-code tabular-nums text-2xl text-[#f7f2e6]">
                          {Number(showStates.pontinhosGame.wordValue || 10)} pts
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {showStates.pontinhosGame.status === 'idle' ? (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12 text-center">
                    Preparando a palavra secreta e sorteando o primeiro participante...
                  </p>
                ) : (
                  <div className="space-y-6 text-center">
                    <p className="text-lg md:text-2xl text-[#f0d58b] font-semibold">
                      Dica: {showStates.pontinhosGame.clue}
                    </p>

                    {/* Word letter tiles */}
                    <div className="flex flex-wrap justify-center gap-2 md:gap-3 py-4">
                      {Array.from(showStates.pontinhosGame.word || '').map((ch, idx) => {
                        if (ch === ' ' || ch === '-') {
                          return (
                            <span key={idx} className="w-5 md:w-8" />
                          );
                        }
                        const norm = normalizePontinhos(ch);
                        const open =
                          showStates.pontinhosGame.wordRevealed ||
                          (showStates.pontinhosGame.revealedLetters || []).includes(norm);
                        return (
                          <div
                            key={idx}
                            className={`w-12 h-14 md:w-16 md:h-20 rounded-xl border-2 flex items-center justify-center font-display text-3xl md:text-5xl font-bold ${
                              open
                                ? 'bg-[#d8b45a] text-[#051613] border-[#f0d58b]'
                                : 'bg-[#071915] border-[#d8b45a]/40 text-transparent'
                            }`}
                          >
                            {open ? ch : '_'}
                          </div>
                        );
                      })}
                    </div>

                    {/* Alphabet status */}
                    <div className="flex flex-wrap justify-center gap-1.5 max-w-3xl mx-auto">
                      {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ltr) => {
                        const revealed = (
                          showStates.pontinhosGame.revealedLetters || []
                        ).includes(ltr);
                        const selected = (
                          showStates.pontinhosGame.selectedLetters || []
                        ).includes(ltr);
                        return (
                          <span
                            key={ltr}
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono-code text-sm font-bold border ${
                              revealed
                                ? 'bg-[#48c78e] text-[#051613] border-[#48c78e]'
                                : selected
                                  ? 'bg-[#a62c38]/35 text-[#ffb3ba] border-[#a62c38]/50 line-through'
                                  : 'bg-[#071915] text-[#9fb1aa] border-white/10'
                            }`}
                          >
                            {ltr}
                          </span>
                        );
                      })}
                    </div>

                    {showStates.pontinhosGame.lastResult && (
                      <div
                        className={`rounded-2xl p-4 text-lg font-bold border ${
                          showStates.pontinhosGame.lastResult.type === 'correct'
                            ? 'bg-[#48c78e]/15 border-[#48c78e]/45 text-[#9bf0c9]'
                            : 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
                        }`}
                      >
                        {showStates.pontinhosGame.lastResult.type === 'correct'
                          ? `${showStates.pontinhosGame.lastResult.participantName} acertou a palavra "${showStates.pontinhosGame.lastResult.correctWord}" e chegou a ${showStates.pontinhosGame.lastResult.totalPoints} pontos!`
                          : `${showStates.pontinhosGame.lastResult.participantName} errou a palavra inteira e zerou nesta prova.`}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* 07 · QUEM CONHECE QUEM? */}
            {liveAttraction === 'who-knows' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                      Atração 07 · Quem Conhece Quem? · Rodada {showStates.whoKnowsGame.round}
                    </p>
                    <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                      {showStates.whoKnowsGame.status === 'active'
                        ? `Pergunta ${showStates.whoKnowsGame.questionIndex + 1} de 6`
                        : 'Duelo de Sintonia'}
                    </h1>
                  </div>
                  <Users className="w-9 h-9 text-[#d8b45a]" />
                </div>

                {showStates.whoKnowsGame.contestants?.length === 2 ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {showStates.whoKnowsGame.contestants.map((p) => {
                        const isChooser = p.id === showStates.whoKnowsGame.chooserId;
                        return (
                          <div
                            key={p.id}
                            className={`rounded-2xl p-5 flex items-center justify-between gap-4 border ${
                              isChooser
                                ? 'bg-[#d8b45a]/15 border-[#d8b45a]/60'
                                : 'inset-card'
                            }`}
                          >
                            <div className="flex items-center gap-4">
                              <Avatar name={p.name} photoUrl={p.photoUrl} sizeClass="w-16 h-16" />
                              <div>
                                <p className="font-display text-2xl font-bold text-[#f7f2e6]">
                                  {p.name}
                                </p>
                                <p className="text-xs uppercase tracking-wider text-[#f0d58b] font-bold">
                                  {isChooser ? 'Responde sobre si' : 'Tenta combinar'}
                                </p>
                              </div>
                            </div>
                            <strong className="font-mono-code tabular-nums text-3xl text-[#f0d58b]">
                              {Number(showStates.whoKnowsGame.points?.[p.id] || 0)} pts
                            </strong>
                          </div>
                        );
                      })}
                    </div>

                    {showStates.whoKnowsGame.status === 'active' &&
                      showStates.whoKnowsGame.questions?.[
                        showStates.whoKnowsGame.questionIndex
                      ] && (
                        <div className="space-y-4">
                          <h2 className="font-display text-2xl md:text-4xl font-bold text-[#f7f2e6]">
                            {showStates.whoKnowsGame.questions[
                              showStates.whoKnowsGame.questionIndex
                            ].question.replaceAll(
                              '{name}',
                              showStates.whoKnowsGame.contestants.find(
                                (p) => p.id === showStates.whoKnowsGame.chooserId
                              )?.name || 'o participante'
                            )}
                          </h2>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {showStates.whoKnowsGame.questions[
                              showStates.whoKnowsGame.questionIndex
                            ].options.map((opt, idx) => (
                              <div
                                key={idx}
                                className="inset-card rounded-2xl p-4 text-xl text-[#f7f2e6]"
                              >
                                <strong className="font-mono-code text-[#d8b45a] mr-2">
                                  {String.fromCharCode(65 + idx)}.
                                </strong>
                                {opt}
                              </div>
                            ))}
                          </div>
                          {showStates.whoKnowsGame.chooserAnswer !== null &&
                            showStates.whoKnowsGame.chooserAnswer !== undefined && (
                              <p className="text-center text-base font-bold text-[#48c78e]">
                                Escolha registrada em segredo! Hora de tentar combinar a resposta.
                              </p>
                            )}
                        </div>
                      )}

                    {['final', 'completed'].includes(showStates.whoKnowsGame.status) && (
                      <div className="rounded-2xl border border-[#48c78e]/45 bg-[#48c78e]/15 p-5 text-center text-xl font-bold text-[#9bf0c9]">
                        {showStates.whoKnowsGame.confirmed
                          ? 'Duelo concluído e pontuações confirmadas no ranking!'
                          : 'Seis perguntas encerradas · Aguardando confirmação do placar'}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12 text-center">
                    Aguardando sorteio da próxima dupla...
                  </p>
                )}
              </section>
            )}

            {/* 08 · ARTISTA MISTERIOSO */}
            {liveAttraction === 'artist' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                      Atração 08 · Artista Misterioso (Grade 6×6)
                    </p>
                    <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                      {showStates.artistGame.status === 'active'
                        ? `Rodada ${showStates.artistGame.round} de 3 · Vez de ${showStates.artistGame.currentParticipantName}`
                        : showStates.artistGame.status === 'completed'
                          ? showStates.artistGame.noWinner
                            ? 'Encerrado sem vencedor'
                            : `Acertou: ${showStates.artistGame.winnerName} (+${showStates.artistGame.awardedPoints} pts)`
                          : 'Aguardando sorteio de artista'}
                    </h1>
                  </div>
                  {showStates.artistGame.status === 'active' && (
                    <div className="rounded-2xl border border-[#d8b45a]/50 bg-[#d8b45a]/15 px-5 py-2.5 text-center">
                      <p className="text-[11px] uppercase tracking-wider text-[#f0d58b]">
                        Valendo
                      </p>
                      <strong className="font-mono-code tabular-nums text-3xl text-[#f7f2e6]">
                        {Math.max(3, Number(showStates.artistGame.points || 10))} pts
                      </strong>
                    </div>
                  )}
                </div>

                {showStates.artistGame.image ? (
                  <div className="max-w-md mx-auto aspect-square w-full grid grid-cols-6 gap-1 rounded-2xl overflow-hidden border-2 border-[#d8b45a]/50 bg-[#051613] p-1">
                    {Array.from({ length: 36 }, (_, idx) => {
                      const row = Math.floor(idx / 6);
                      const col = idx % 6;
                      const open =
                        (showStates.artistGame.revealedSquares || []).includes(idx) ||
                        (showStates.artistGame.status === 'completed' &&
                          !showStates.artistGame.noWinner);
                      const code = 'ABCDEF'[col] + (row + 1);

                      if (open) {
                        return (
                          <div
                            key={idx}
                            className="w-full h-full rounded-sm"
                            style={{
                              backgroundImage: `url("${showStates.artistGame.image}")`,
                              backgroundSize: '600% 600%',
                              backgroundPosition: `${col * 20}% ${row * 20}%`,
                            }}
                          />
                        );
                      }

                      return (
                        <div
                          key={idx}
                          className="w-full h-full rounded-sm bg-[#0a221d] border border-[#d8b45a]/25 flex items-center justify-center font-mono-code text-xs md:text-sm font-bold text-[#d8b45a]/80"
                        >
                          {code}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12 text-center">
                    Aguardando início da rodada do Artista Misterioso...
                  </p>
                )}
              </section>
            )}

            {/* 09 · BOMBA RELÓGIO */}
            {liveAttraction === 'bomb' && (
              <section className="surface-card rounded-3xl p-8 md:p-10 space-y-6">
                {showStates.bombGame.status === 'idle' && (
                  <div className="py-12 text-center space-y-3">
                    <Timer className="w-14 h-14 text-[#d8b45a] mx-auto" />
                    <h1 className="font-display text-4xl font-bold text-[#f7f2e6]">
                      Bomba Relógio de Natal
                    </h1>
                    <p className="text-xl text-[#b6c4be]">
                      Aguardando sorteio da fila oficial de participantes...
                    </p>
                  </div>
                )}

                {showStates.bombGame.status === 'ready' && (
                  <div className="py-8 text-center space-y-5">
                    <p className="text-sm uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
                      Próximo Participante Convocado
                    </p>
                    <div className="flex justify-center">
                      <Avatar
                        name={showStates.bombGame.currentParticipantName}
                        photoUrl={showStates.bombGame.currentParticipantPhoto}
                        sizeClass="w-36 h-36"
                        textSizeClass="text-5xl"
                      />
                    </div>
                    <h1 className="font-display text-5xl font-bold text-[#f7f2e6]">
                      {showStates.bombGame.currentParticipantName}
                    </h1>
                    <p className="text-xl text-[#c8d4ce]">
                      Você aceita o desafio de 01:30? (+5 pts por acerto)
                    </p>
                  </div>
                )}

                {(showStates.bombGame.status === 'active' ||
                  showStates.bombGame.status === 'revealing') && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                      <div className="flex items-center gap-4">
                        <Avatar
                          name={showStates.bombGame.currentParticipantName}
                          photoUrl={showStates.bombGame.currentParticipantPhoto}
                          sizeClass="w-16 h-16"
                        />
                        <div>
                          <p className="text-xs uppercase tracking-widest text-[#d8b45a] font-bold">
                            Na Bomba Agora ·{' '}
                            {Number(
                              showStates.bombGame.participantPoints?.[
                                showStates.bombGame.currentParticipantId || ''
                              ] || 0
                            )}{' '}
                            pts
                          </p>
                          <h2 className="font-display text-3xl font-bold text-[#f7f2e6]">
                            {showStates.bombGame.currentParticipantName}
                          </h2>
                        </div>
                      </div>
                      <div className="inset-card rounded-2xl px-6 py-3 text-center">
                        <p className="text-[11px] uppercase tracking-wider text-[#d8b45a]">
                          {showStates.bombGame.status === 'revealing'
                            ? 'Gabarito (3s)'
                            : 'Tempo restante'}
                        </p>
                        <strong className="font-mono-code tabular-nums text-4xl text-[#f0d58b]">
                          {showStates.bombGame.status === 'revealing'
                            ? 'PAUSADO'
                            : formatBombTimer(showStates.bombGame, bombNow)}
                        </strong>
                      </div>
                    </div>

                    {showStates.bombGame.questions?.[showStates.bombGame.questionIndex] && (
                      <div className="space-y-4">
                        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                          {
                            showStates.bombGame.questions[showStates.bombGame.questionIndex]
                              .question
                          }
                        </h1>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {showStates.bombGame.questions[
                            showStates.bombGame.questionIndex
                          ].options.map((opt, idx) => {
                            const isRevealing = showStates.bombGame.status === 'revealing';
                            const isCorrect =
                              isRevealing &&
                              Number(showStates.bombGame.correctAnswer) === idx;
                            const isWrongSelected =
                              isRevealing &&
                              Number(showStates.bombGame.selectedAnswer) === idx &&
                              !isCorrect;
                            return (
                              <div
                                key={idx}
                                className={`rounded-2xl p-5 border text-xl flex items-center gap-3 ${
                                  isCorrect
                                    ? 'bg-[#48c78e]/20 border-[#48c78e] text-[#9bf0c9] font-bold'
                                    : isWrongSelected
                                      ? 'bg-[#a62c38]/25 border-[#a62c38] text-[#ffb3ba]'
                                      : 'inset-card text-[#f7f2e6]'
                                }`}
                              >
                                <span className="font-mono-code font-bold text-[#d8b45a]">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                <span>{opt}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {showStates.bombGame.status === 'completed' && (
                  <div className="space-y-5">
                    <div className="text-center">
                      <p className="text-xs uppercase tracking-[0.26em] text-[#48c78e] font-bold">
                        {(showStates.bombGame.winnerNames || []).length > 1
                          ? 'Vencedores Empatados'
                          : 'Campeão da Bomba Relógio'}
                      </p>
                      <h1 className="font-display text-4xl font-bold text-[#f0d58b] mt-1">
                        {(showStates.bombGame.winnerNames || []).join(' · ') ||
                          'Prova concluída'}
                      </h1>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(showStates.bombGame.finalRanking || []).map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="inset-card rounded-xl px-4 py-3 flex justify-between text-lg"
                        >
                          <span>
                            {idx + 1}. {entry.name}
                          </span>
                          <strong className="font-mono-code tabular-nums text-[#f0d58b]">
                            {entry.points} pts
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 10 · SINUCA */}
            {liveAttraction === 'pool' && (
              <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
                <p className="text-xs md:text-sm uppercase tracking-[0.26em] text-[#d8b45a] font-bold">
                  Atração 10 · Sinuca (5 tacadas · 3 pts por acerto)
                </p>
                {showStates.poolGame.currentParticipantName ? (
                  <>
                    <div className="flex justify-center">
                      <Avatar
                        name={showStates.poolGame.currentParticipantName}
                        photoUrl={showStates.poolGame.currentParticipantPhoto}
                        sizeClass="w-32 h-32 md:w-40 md:h-40"
                        textSizeClass="text-4xl"
                      />
                    </div>
                    <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                      {showStates.poolGame.currentParticipantName}
                    </h1>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-4xl mx-auto">
                      {Array.from({ length: 5 }, (_, idx) => {
                        const att = showStates.poolGame.attempts?.[idx];
                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl p-5 border ${
                              att?.result === 'correct'
                                ? 'bg-[#48c78e]/15 border-[#48c78e]/50 text-[#9bf0c9]'
                                : att?.result === 'wrong'
                                  ? 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
                                  : 'inset-card text-[#b6c4be]'
                            }`}
                          >
                            <p className="text-xs uppercase tracking-widest font-bold">
                              Tacada {idx + 1}
                            </p>
                            <div className="mt-2 flex justify-center">
                              {att?.result === 'correct' ? (
                                <CheckCircle2 className="w-8 h-8" />
                              ) : att?.result === 'wrong' ? (
                                <XCircle className="w-8 h-8" />
                              ) : (
                                <Clock className="w-8 h-8 opacity-50" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-3xl font-mono-code tabular-nums font-bold text-[#f0d58b]">
                      Total:{' '}
                      {(showStates.poolGame.attempts || []).filter(
                        (a) => a.result === 'correct'
                      ).length * 3}{' '}
                      pts
                    </div>
                  </>
                ) : (
                  <p className="font-display text-3xl text-[#c8d4ce] py-12">
                    Aguardando sorteio do próximo jogador de Sinuca...
                  </p>
                )}
              </section>
            )}

            {/* 11 · AMIGO SECRETO */}
            {liveAttraction === 'amigo-secreto' && (
              <div className="space-y-6">
                <AttractionVisual attractionId="amigo-secreto" />
                <div className="surface-card rounded-2xl p-5 flex items-center justify-center gap-3 text-lg text-[#f0d58b] font-semibold">
                  <Gift className="w-6 h-6 text-[#d8b45a]" />
                  <span>
                    {showStates.amigoSecretoGame.confirmed
                      ? 'Confraternização concluída · Nenhuma pontuação alterada no ranking'
                      : 'Momento de confraternização e troca de presentes em família'}
                  </span>
                </div>
              </div>
            )}

            {/* 12 · MOMENTO DO CORAÇÃO */}
            {liveAttraction === 'momento-coracao' && (
              <div className="space-y-6">
                <AttractionVisual attractionId="momento-coracao" />
                <div className="surface-card rounded-2xl p-5 flex items-center justify-center gap-3 text-lg text-[#f0d58b] font-semibold">
                  <Heart className="w-6 h-6 text-[#d8b45a]" />
                  <span>
                    {showStates.momentoCoracaoGame.confirmed
                      ? 'Momento do Coração concluído · Preparando o Grande Campeão'
                      : 'Um momento especial para celebrar a união da família'}
                  </span>
                </div>
              </div>
            )}

            {/* 13 · GRANDE CAMPEÃO */}
            {liveAttraction === 'grande-campeao' && (
              <section className="surface-card rounded-3xl p-8 md:p-12 text-center space-y-8">
                {(showStates.grandChampionPublic.phase === 'waiting' ||
                  showStates.grandChampionPublic.phase === 'suspense') && (
                  <div className="py-10 space-y-5">
                    <Crown className="w-16 h-16 text-[#d8b45a] mx-auto" />
                    <p className="text-sm uppercase tracking-[0.3em] text-[#d8b45a] font-bold">
                      Atração 13 · Cerimônia de Premiação
                    </p>
                    <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6]">
                      Quem será o Grande Campeão de 2026?
                    </h1>
                    <p className="text-xl text-[#c8d4ce] max-w-2xl mx-auto">
                      {showStates.grandChampionPublic.phase === 'suspense'
                        ? 'Atenção no palco! A contagem oficial está prestes a ser revelada...'
                        : 'Aguardando o início dos discursos oficiais.'}
                    </p>
                  </div>
                )}

                {(showStates.grandChampionPublic.phase === 'revealed' ||
                  showStates.grandChampionPublic.phase === 'finished') && (
                  <div className="space-y-8">
                    <div className="space-y-2">
                      <Sparkles className="w-10 h-10 text-[#d8b45a] mx-auto" />
                      <p className="text-sm uppercase tracking-[0.32em] text-[#f0d58b] font-bold">
                        Resultado Oficial · Natal Show 2026
                      </p>
                      <h1 className="font-display text-4xl md:text-6xl font-bold text-[#d8b45a]">
                        {showStates.grandChampionPublic.placement || 'GRANDE CAMPEÃO'}
                      </h1>
                    </div>

                    <div
                      className={`grid gap-6 mx-auto ${
                        (showStates.grandChampionPublic.winners || []).length === 1
                          ? 'max-w-md grid-cols-1'
                          : 'max-w-4xl grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {(showStates.grandChampionPublic.winners || []).map((winner) => (
                        <div
                          key={winner.participantId}
                          className="rounded-3xl border-2 border-[#d8b45a] bg-[#0d2e27] p-8 space-y-4 shadow-2xl"
                        >
                          <div className="flex justify-center">
                            <Avatar
                              name={winner.participantName}
                              photoUrl={winner.photoUrl}
                              sizeClass="w-32 h-32 md:w-40 md:h-40"
                              textSizeClass="text-4xl"
                            />
                          </div>
                          <h2 className="font-display text-3xl md:text-4xl font-bold text-[#f7f2e6]">
                            {winner.participantName}
                          </h2>
                          <strong className="inline-block font-mono-code tabular-nums text-3xl text-[#f0d58b]">
                            {winner.points} pontos
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};
