import React from 'react';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { BOMB_QUESTIONS } from '../../data/bombQuestions';
import { shuffleList } from '../../data/roster';
import { INITIAL_BOMB } from '../../data/initialStates';
import type { BombState, Participant } from '../../types/natalShow';
import { Avatar } from '../common/Avatar';

interface BombRelogioAdminProps {
  game: BombState;
  now: number;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export function buildBombNextState(
  current: BombState,
  participantPoints: Record<string, number>,
  declinedIds: string[] = current.declinedIds || []
): Partial<BombState> {
  const nextIndex = Number(current.currentIndex || 0) + 1;
  const contestants = current.contestants || [];

  if (nextIndex >= contestants.length) {
    const ranked = contestants.map((person) => ({
      id: person.id,
      name: person.name,
      points: Number(participantPoints[person.id] || 0),
    }));
    const highest = ranked.length ? Math.max(...ranked.map((p) => p.points)) : 0;
    const winners = ranked.filter((p) => p.points === highest);

    return {
      status: 'completed',
      phase: 'finished',
      currentIndex: nextIndex,
      currentParticipantId: null,
      currentParticipantName: '',
      currentParticipantPhoto: '',
      drawnIds: current.drawnIds || [],
      declinedIds,
      participantPoints,
      endsAt: null,
      remainingMs: 0,
      winnerIds: winners.map((p) => p.id),
      winnerNames: winners.map((p) => p.name),
      finalRanking: ranked.sort((a, b) => b.points - a.points),
      confirmed: true,
    };
  }

  const next = contestants[nextIndex];
  return {
    status: 'ready',
    phase: 'waiting',
    currentIndex: nextIndex,
    currentParticipantId: next.id,
    currentParticipantName: next.name,
    currentParticipantPhoto: next.photoUrl || '',
    drawnIds: [...new Set([...(current.drawnIds || []), next.id])],
    declinedIds,
    participantPoints,
    remainingMs: 90000,
    endsAt: null,
    selectedAnswer: null,
    correctAnswer: null,
    lastAnswerCorrect: null,
    revealUntil: null,
  };
}

export function formatBombTimer(game: BombState, now: number): string {
  const remaining =
    game.status === 'active' && game.endsAt
      ? Math.max(0, Math.ceil((Number(game.endsAt) - now) / 1000))
      : Number(game.remainingMs || 0) > 0
        ? Math.ceil(Number(game.remainingMs) / 1000)
        : 0;
  return `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
}

export const BombRelogioAdmin: React.FC<BombRelogioAdminProps> = ({
  game,
  now,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  const currentQuestion = game.questions?.[game.questionIndex];
  const currentPoints = game.currentParticipantId
    ? Number(game.participantPoints?.[game.currentParticipantId] || 0)
    : 0;

  async function drawParticipantsQueue() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes de iniciar a Bomba Relógio.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as BombState) : INITIAL_BOMB;
        if (
          !['idle', 'completed'].includes(current.status) &&
          !(current.status === 'ready' && !current.currentParticipantId)
        ) {
          throw new Error('Encerre a prova atual antes de iniciar novo sorteio.');
        }
        const contestants = shuffleList(drawParticipants).map((p) => ({
          id: p.id,
          name: p.name,
          photoUrl: p.photoUrl || '',
        }));
        const questions = shuffleList(BOMB_QUESTIONS);
        const first = contestants[0];
        tx.set(ref, {
          ...INITIAL_BOMB,
          status: 'ready',
          phase: 'waiting',
          contestants,
          currentIndex: 0,
          currentParticipantId: first.id,
          currentParticipantName: first.name,
          currentParticipantPhoto: first.photoUrl,
          drawnIds: [first.id],
          questions,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Fila sorteada! Primeiro participante convocado na TV.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear fila.');
    } finally {
      setBusy(false);
    }
  }

  async function acceptParticipant() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Nenhum participante foi sorteado.');
        const current = snap.data() as BombState;
        if (current.status !== 'ready' || !current.currentParticipantId) {
          throw new Error('Não há participante aguardando para iniciar.');
        }
        if (!current.questions?.[current.questionIndex]) {
          throw new Error('As perguntas disponíveis terminaram.');
        }
        tx.update(ref, {
          status: 'active',
          phase: 'playing',
          remainingMs: 90000,
          endsAt: Date.now() + 90000,
          selectedAnswer: null,
          correctAnswer: null,
          lastAnswerCorrect: null,
          revealUntil: null,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Desafio iniciado! 1 minuto e 30 segundos no relógio.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao iniciar desafio.');
    } finally {
      setBusy(false);
    }
  }

  async function declineParticipant(participantId: string) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Prova não encontrada.');
        const current = snap.data() as BombState;
        if (current.status !== 'ready' || current.currentParticipantId !== participantId) {
          throw new Error('Este participante não está aguardando confirmação.');
        }
        const declinedIds = [...new Set([...(current.declinedIds || []), participantId])];
        const next = buildBombNextState(current, current.participantPoints || {}, declinedIds);
        tx.update(ref, { ...next, updatedAt: serverTimestamp() });
      });
      setNotice('Recusa registrada. Participante não será sorteado novamente.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao pular participante.');
    } finally {
      setBusy(false);
    }
  }

  async function answerQuestion(selectedIndex: number) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Prova não encontrada.');
        const current = snap.data() as BombState;
        if (current.status !== 'active' || !current.currentParticipantId) {
          throw new Error('Não há pergunta ativa.');
        }
        if (Date.now() >= Number(current.endsAt || 0)) {
          throw new Error('O tempo deste participante terminou.');
        }
        const question = current.questions?.[current.questionIndex];
        if (!question) throw new Error('Pergunta indisponível.');

        const correctAnswer = Number(question.answer);
        const isCorrect = Number(selectedIndex) === correctAnswer;
        const participantPoints = { ...(current.participantPoints || {}) };
        const pid = current.currentParticipantId;
        if (isCorrect) {
          participantPoints[pid] = Number(participantPoints[pid] || 0) + 5;
        }
        const remainingMs = Math.max(0, Number(current.endsAt) - Date.now());

        tx.update(ref, {
          status: 'revealing',
          phase: 'playing',
          participantPoints,
          totalPoints: Number(current.totalPoints || 0) + (isCorrect ? 5 : 0),
          remainingMs,
          endsAt: null,
          selectedAnswer: Number(selectedIndex),
          correctAnswer,
          lastAnswerCorrect: isCorrect,
          revealUntil: Date.now() + 3000,
          usedQuestionIds: [...new Set([...(current.usedQuestionIds || []), question.id])],
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Resposta registrada. Exibindo gabarito por 3 segundos.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar resposta.');
    } finally {
      setBusy(false);
    }
  }

  async function finishParticipant() {
    setBusy(true);
    try {
      const scoreRef = doc(collection(db, 'scores'));
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = snap.data() as BombState;
        if (!['active', 'revealing'].includes(current.status) || !current.currentParticipantId) {
          return;
        }
        const pid = current.currentParticipantId;
        const participant = (current.contestants || []).find((p) => p.id === pid);
        const pts = Number(current.participantPoints?.[pid] || 0);
        const scoredIds = current.scoredParticipantIds || [];

        if (!scoredIds.includes(pid) && pts > 0 && participant) {
          tx.set(scoreRef, {
            attraction: 'bomba-relogio-natal',
            participantId: pid,
            participantName: participant.name,
            points: pts,
            confirmed: true,
            createdAt: serverTimestamp(),
          });
        }

        const currentQuestionItem = current.questions?.[current.questionIndex];
        const nextBase: BombState = {
          ...current,
          questionIndex: Number(current.questionIndex || 0) + 1,
          usedQuestionIds: currentQuestionItem
            ? [...new Set([...(current.usedQuestionIds || []), currentQuestionItem.id])]
            : current.usedQuestionIds || [],
        };
        const next = buildBombNextState(
          nextBase,
          current.participantPoints || {},
          current.declinedIds || []
        );

        tx.update(ref, {
          ...next,
          scoredParticipantIds: [...new Set([...scoredIds, pid])],
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Participação encerrada. Próximo participante chamado.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao encerrar participação.');
    } finally {
      setBusy(false);
    }
  }

  const ranked = (game.contestants || [])
    .map((p) => ({ ...p, points: Number(game.participantPoints?.[p.id] || 0) }))
    .sort((a, b) => b.points - a.points);

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 09 · Bomba Relógio de Natal
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Desafio Contra o Tempo
          </h2>
        </div>
        <span className="text-xs font-mono-code tabular-nums text-[#f0d58b]">
          {(game.contestants || []).length > 0
            ? `${Math.min(game.currentIndex + 1, game.contestants.length)}/${game.contestants.length}`
            : 'Aguardando'}
        </span>
      </div>

      <p className="text-sm text-[#b6c4be]">
        Cada participante tem <strong className="text-[#f0d58b]">01:30</strong>. Acerto vale 5 pontos; resposta revelada por 3 segundos com o relógio pausado.
      </p>

      {(game.status === 'idle' ||
        (game.status === 'ready' && !game.currentParticipantId)) && (
        <button
          type="button"
          disabled={busy || drawParticipants.length === 0}
          onClick={drawParticipantsQueue}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
        >
          Sortear fila de participantes
        </button>
      )}

      {game.status === 'ready' && game.currentParticipantId && (
        <div className="inset-card rounded-xl p-5 text-center space-y-4">
          <div className="flex justify-center">
            <Avatar
              name={game.currentParticipantName}
              photoUrl={game.currentParticipantPhoto}
              sizeClass="w-20 h-20"
              textSizeClass="text-2xl"
            />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              Participante da Vez
            </p>
            <h3 className="font-display text-2xl font-bold text-[#f7f2e6]">
              {game.currentParticipantName}
            </h3>
            <p className="text-xs text-[#b6c4be] mt-1">O participante aceita o desafio?</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={acceptParticipant}
              className="py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
            >
              Iniciar desafio (01:30)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => declineParticipant(game.currentParticipantId!)}
              className="py-3 rounded-xl border border-white/15 bg-white/5 text-[#f7f2e6] font-semibold text-sm hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              Pular participante
            </button>
          </div>
        </div>
      )}

      {(game.status === 'active' || game.status === 'revealing') && (
        <div className="space-y-4">
          <div className="inset-card rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                name={game.currentParticipantName}
                photoUrl={game.currentParticipantPhoto}
                sizeClass="w-11 h-11"
              />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#b6c4be]">
                  Em disputa · {currentPoints} pts
                </p>
                <p className="font-bold text-base text-[#f7f2e6]">
                  {game.currentParticipantName}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#d8b45a]">
                {game.status === 'revealing' ? 'Pausado' : 'Tempo'}
              </p>
              <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
                {game.status === 'revealing' ? '3s' : formatBombTimer(game, now)}
              </strong>
            </div>
          </div>

          <div className="inset-card rounded-xl p-4 space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              Pergunta {Number(game.questionIndex || 0) + 1}
            </p>
            <h3 className="font-display text-lg text-[#f7f2e6]">
              {currentQuestion?.question || 'Pergunta indisponível'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(currentQuestion?.options || []).map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || game.status !== 'active'}
                  onClick={() => answerQuestion(idx)}
                  className="text-left px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#071915] text-sm text-[#f7f2e6] hover:border-[#d8b45a]/50 cursor-pointer disabled:opacity-55"
                >
                  <span className="font-mono-code font-bold text-[#d8b45a] mr-2">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {game.status === 'revealing' && (
            <div
              className={`rounded-xl px-4 py-3 text-sm font-bold border ${
                game.lastAnswerCorrect
                  ? 'bg-[#48c78e]/15 border-[#48c78e]/45 text-[#9bf0c9]'
                  : 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
              }`}
            >
              {game.lastAnswerCorrect ? 'ACERTOU · +5 PONTOS' : 'ERROU · 0 PONTOS'} — Resposta correta:{' '}
              {String.fromCharCode(65 + Number(game.correctAnswer))}
            </div>
          )}

          {game.status === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={finishParticipant}
              className="w-full py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              Encerrar participação agora
            </button>
          )}
        </div>
      )}

      {game.status === 'completed' && (
        <div className="space-y-4">
          <div className="inset-card rounded-xl p-4">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              {(game.winnerNames || []).length > 1 ? 'Vencedores empatados' : 'Resultado Final'}
            </p>
            <h3 className="font-display text-xl font-bold text-[#f7f2e6] mt-0.5 mb-3">
              {(game.winnerNames || []).join(' · ') || 'Prova concluída'}
            </h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {ranked.map((person, idx) => (
                <div
                  key={person.id}
                  className="flex justify-between text-sm py-1.5 border-t border-white/10"
                >
                  <span className="text-[#f7f2e6]">
                    {idx + 1}. {person.name}
                  </span>
                  <strong className="font-mono-code tabular-nums text-[#f0d58b]">
                    {person.points} pts
                  </strong>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={busy || drawParticipants.length === 0}
            onClick={drawParticipantsQueue}
            className="w-full py-3 rounded-xl border border-[#d8b45a]/45 bg-[#d8b45a]/15 text-[#f0d58b] font-bold text-sm hover:bg-[#d8b45a]/25 cursor-pointer disabled:opacity-50"
          >
            Nova rodada da Bomba Relógio
          </button>
        </div>
      )}
    </section>
  );
};
