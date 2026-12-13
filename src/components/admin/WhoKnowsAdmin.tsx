import React from 'react';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { shuffleList } from '../../data/roster';
import { WHO_KNOWS_QUESTIONS } from '../../data/whoKnowsQuestions';
import { INITIAL_WHO_KNOWS } from '../../data/initialStates';
import type { Participant, WhoKnowsState } from '../../types/natalShow';

interface WhoKnowsAdminProps {
  game: WhoKnowsState;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export const WhoKnowsAdmin: React.FC<WhoKnowsAdminProps> = ({
  game,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  const currentQuestion = game.questions?.[game.questionIndex];
  const chooser = game.contestants?.find((p) => p.id === game.chooserId);
  const guesser = game.contestants?.find((p) => p.id === game.guesserId);
  const options = currentQuestion?.options || [];

  async function startRound() {
    if (drawParticipants.length < 2) {
      setNotice('Cadastre pelo menos dois participantes elegíveis.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'quem-conhece-quem');
        const snap = await tx.get(ref);
        const current: WhoKnowsState = snap.exists()
          ? { ...INITIAL_WHO_KNOWS, ...(snap.data() as Partial<WhoKnowsState>) }
          : INITIAL_WHO_KNOWS;

        if (current.status === 'active') {
          throw new Error('Conclua as seis perguntas antes de sortear outra dupla.');
        }

        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const counts = new Map<string, number>(
          drawParticipants.map((p) => [p.id, used.filter((id) => id === p.id).length])
        );
        const minCount = Math.min(...counts.values());
        const leastUsed = drawParticipants.filter((p) => counts.get(p.id) === minCount);

        let pickedParticipants: Participant[];
        if (leastUsed.length >= 2) {
          pickedParticipants = shuffleList(leastUsed).slice(0, 2);
        } else {
          const remainingCandidates = drawParticipants.filter(
            (p) => (counts.get(p.id) || 0) > minCount
          );
          const nextCount = Math.min(
            ...remainingCandidates.map((p) => counts.get(p.id) || 0)
          );
          const nextTier = remainingCandidates.filter(
            (p) => (counts.get(p.id) || 0) === nextCount
          );
          pickedParticipants = [leastUsed[0], ...shuffleList(nextTier).slice(0, 1)];
        }

        const picked = pickedParticipants.map((p) => ({
          id: p.id,
          name: p.name,
          photoUrl: p.photoUrl || '',
        }));
        const questionSet = shuffleList(WHO_KNOWS_QUESTIONS).slice(0, 6);

        tx.set(ref, {
          ...INITIAL_WHO_KNOWS,
          status: 'active',
          contestants: picked,
          drawnIds: [...used, ...picked.map((p) => p.id)],
          round: Number(current.round || 1),
          questions: questionSet,
          chooserId: picked[1].id,
          guesserId: picked[0].id,
          points: { [picked[0].id]: 0, [picked[1].id]: 0 },
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Dupla sorteada para Quem Conhece Quem!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear dupla.');
    } finally {
      setBusy(false);
    }
  }

  async function selectAnswer(role: 'chooser' | 'guesser', index: number) {
    if (busy || game.status !== 'active') return;
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'quem-conhece-quem');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Nenhuma rodada iniciada.');
        const current = snap.data() as WhoKnowsState;
        if (current.status !== 'active' || current.confirmed) {
          throw new Error('A rodada não está ativa.');
        }

        if (role === 'chooser') {
          if (current.chooserAnswer !== null && current.chooserAnswer !== undefined) {
            throw new Error('Quem responde sobre si já escolheu. Registre a tentativa do adversário.');
          }
          tx.update(ref, { chooserAnswer: index, updatedAt: serverTimestamp() });
          return;
        }

        if (current.chooserAnswer === null || current.chooserAnswer === undefined) {
          throw new Error('Primeiro registre a escolha do participante sobre si mesmo.');
        }
        if (current.guesserAnswer !== null && current.guesserAnswer !== undefined) {
          throw new Error('Esta pergunta já foi respondida.');
        }

        const matched = Number(current.chooserAnswer) === Number(index);
        const points = { ...(current.points || {}) };
        if (current.chooserId) {
          points[current.chooserId] =
            Number(points[current.chooserId] || 0) + (matched ? 3 : 0);
        }

        const history = [
          ...(current.history || []),
          {
            questionId: current.questions[current.questionIndex]?.id,
            chooserId: current.chooserId,
            guesserId: current.guesserId,
            chooserAnswer: Number(current.chooserAnswer),
            guesserAnswer: Number(index),
            matched,
            pointsEarned: matched ? 3 : 0,
          },
        ];

        const nextIndex = Number(current.questionIndex || 0) + 1;
        const isLast = nextIndex >= 6;
        tx.update(ref, {
          points,
          history,
          questionIndex: nextIndex,
          chooserId: isLast ? current.chooserId : current.guesserId,
          guesserId: isLast ? current.guesserId : current.chooserId,
          chooserAnswer: null,
          guesserAnswer: null,
          status: isLast ? 'final' : 'active',
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar resposta.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmRound() {
    if (game.status !== 'final' || game.confirmed) return;
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'quem-conhece-quem');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'final' || snap.data().confirmed) {
          throw new Error('Esta rodada já foi confirmada.');
        }
        const current = snap.data() as WhoKnowsState;
        for (const person of current.contestants || []) {
          const pts = Number(current.points?.[person.id] || 0);
          if (pts > 0) {
            const scoreRef = doc(collection(db, 'scores'));
            tx.set(scoreRef, {
              attraction: 'who-knows',
              participantId: person.id,
              participantName: person.name,
              points: pts,
              confirmed: true,
              round: Number(current.round || 1),
              questions: current.history || [],
              createdAt: serverTimestamp(),
            });
          }
        }
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Pontuação de Quem Conhece Quem? confirmada e enviada ao ranking!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar rodada.');
    } finally {
      setBusy(false);
    }
  }

  async function closeRound() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'quem-conhece-quem');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as WhoKnowsState) : INITIAL_WHO_KNOWS;
        if (!current.confirmed) {
          throw new Error('Confirme a pontuação antes de preparar outra dupla.');
        }
        tx.set(ref, {
          ...INITIAL_WHO_KNOWS,
          drawnIds: current.drawnIds || [],
          round: Number(current.round || 1) + 1,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao preparar nova dupla.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 07 · Quem Conhece Quem?
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Duelo em Dupla
          </h2>
        </div>
        <span className="text-xs font-mono-code tabular-nums text-[#48c78e] font-bold">
          Rodada {game.round || 1}
        </span>
      </div>

      <p className="text-sm text-[#b6c4be]">
        A pessoa escolhida responde sobre si mesma e o adversário tenta combinar. Cada combinação vale{' '}
        <strong className="text-[#f0d58b]">3 pontos</strong> para quem respondeu sobre si. Os papéis se invertem a cada pergunta.
      </p>

      {game.contestants?.length === 2 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {game.contestants.map((person) => {
            const isChooser = person.id === game.chooserId;
            return (
              <div
                key={person.id}
                className={`inset-card rounded-xl p-3.5 flex items-center justify-between ${
                  isChooser ? 'border-[#d8b45a]/55' : ''
                }`}
              >
                <div>
                  <p className="font-bold text-sm text-[#f7f2e6]">{person.name}</p>
                  <p className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-semibold">
                    {isChooser ? 'Responde sobre si' : 'Tenta combinar'}
                  </p>
                </div>
                <strong className="font-mono-code tabular-nums text-lg text-[#f0d58b]">
                  {Number(game.points?.[person.id] || 0)} pts
                </strong>
              </div>
            );
          })}
        </div>
      )}

      {game.status === 'idle' && (
        <button
          type="button"
          disabled={busy || drawParticipants.length < 2}
          onClick={startRound}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
        >
          Sortear dupla e iniciar 6 perguntas
        </button>
      )}

      {game.status === 'active' && currentQuestion && (
        <div className="space-y-4">
          <div className="inset-card rounded-xl p-4">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              Pergunta {game.questionIndex + 1} de 6
            </p>
            <h3 className="font-display text-xl text-[#f7f2e6] mt-1">
              {currentQuestion.question.replaceAll('{name}', chooser?.name || 'o participante')}
            </h3>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#f0d58b]">
              1º passo — {chooser?.name} responde sobre si:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={
                    busy ||
                    (game.chooserAnswer !== null && game.chooserAnswer !== undefined)
                  }
                  onClick={() => selectAnswer('chooser', idx)}
                  className={`text-left px-3.5 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                    game.chooserAnswer === idx
                      ? 'bg-[#d8b45a] text-[#051613] border-[#f0d58b] font-bold'
                      : 'bg-[#071915] text-[#f7f2e6] border-white/15 hover:border-[#d8b45a]/50'
                  }`}
                >
                  <span className="font-mono-code font-bold mr-2">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {game.chooserAnswer !== null && game.chooserAnswer !== undefined && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <p className="text-xs font-semibold text-[#48c78e]">
                2º passo — {guesser?.name} tenta combinar a mesma resposta:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy}
                    onClick={() => selectAnswer('guesser', idx)}
                    className="text-left px-3.5 py-3 rounded-xl border border-[#48c78e]/35 bg-[#071915] text-sm font-medium text-[#f7f2e6] hover:bg-[#48c78e]/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span className="font-mono-code font-bold mr-2 text-[#48c78e]">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {game.status === 'final' && (
        <button
          type="button"
          disabled={busy || game.confirmed}
          onClick={confirmRound}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
        >
          Confirmar pontuação no ranking
        </button>
      )}

      {game.status === 'completed' && (
        <button
          type="button"
          disabled={busy}
          onClick={closeRound}
          className="w-full py-3 rounded-xl border border-[#d8b45a]/45 bg-[#d8b45a]/15 text-[#f0d58b] font-bold text-sm hover:bg-[#d8b45a]/25 transition-colors cursor-pointer disabled:opacity-50"
        >
          Preparar próxima dupla
        </button>
      )}
    </section>
  );
};
