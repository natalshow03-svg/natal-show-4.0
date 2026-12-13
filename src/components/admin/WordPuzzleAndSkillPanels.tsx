import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { DEFAULT_ARTIST_BANK } from '../../data/artistBank';
import { normalizePontinhos, PONTINHOS_WORDS } from '../../data/pontinhosWords';
import { shuffleList } from '../../data/roster';
import {
  INITIAL_ARTIST,
  INITIAL_MYSTERY,
  INITIAL_PONTINHOS,
  INITIAL_POOL,
} from '../../data/initialStates';
import type {
  ArtistBankItem,
  ArtistState,
  MysteryState,
  Participant,
  PontinhosState,
  PoolState,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';
import type { ConfirmDialogState } from '../common/ConfirmActionModal';

interface MysteryPanelProps {
  game: MysteryState;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export const MysteryPanel: React.FC<MysteryPanelProps> = ({
  game,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  async function drawParticipant() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'caixa-misteriosa');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as MysteryState) : INITIAL_MYSTERY;
        if (current.status === 'active' && !current.confirmed) {
          throw new Error('Finalize os três objetos antes de sortear novamente.');
        }
        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const eligible = drawParticipants.filter((p) => !used.includes(p.id));
        if (!eligible.length) {
          throw new Error(
            'Todos os participantes já foram sorteados na Caixa Misteriosa. Não haverá repetição automática.'
          );
        }
        const picked = eligible[Math.floor(Math.random() * eligible.length)];
        tx.set(ref, {
          ...INITIAL_MYSTERY,
          status: 'active',
          currentParticipantId: picked.id,
          currentParticipantName: picked.name,
          currentParticipantPhoto: picked.photoUrl || '',
          drawnIds: [...used, picked.id],
          objects: INITIAL_MYSTERY.objects,
          confirmed: false,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Participante sorteado para a Caixa Misteriosa!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear.');
    } finally {
      setBusy(false);
    }
  }

  async function updateObject(index: number, result: 'correct' | 'wrong') {
    const nextObjects = (game.objects || INITIAL_MYSTERY.objects).map((item, i) =>
      i === index ? { result } : item
    );
    try {
      await setDoc(
        doc(db, 'shows', 'caixa-misteriosa'),
        { objects: nextObjects, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar objeto.');
    }
  }

  async function confirmScore() {
    const objects = game.objects || [];
    if (
      !game.currentParticipantId ||
      game.confirmed ||
      objects.length !== 3 ||
      objects.some((item) => !item.result)
    ) {
      setNotice('Registre acerto ou erro nos três objetos antes de confirmar.');
      return;
    }
    const correct = objects.filter((item) => item.result === 'correct').length;
    const points = correct * 5;
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'caixa-misteriosa');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().confirmed) {
          throw new Error('Esta rodada já foi confirmada.');
        }
        const g = snap.data() as MysteryState;
        tx.set(doc(collection(db, 'scores')), {
          attraction: 'caixa-misteriosa',
          participantId: g.currentParticipantId,
          participantName: g.currentParticipantName,
          objects: g.objects,
          identifiedObjects: correct,
          points,
          confirmed: true,
          createdAt: serverTimestamp(),
        });
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      });
      setNotice(`Caixa Misteriosa confirmada: ${points} pontos.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar.');
    } finally {
      setBusy(false);
    }
  }

  const remaining = drawParticipants.filter(
    (p) => !(game.drawnIds || []).includes(p.id)
  ).length;
  const previewPoints =
    (game.objects || []).filter((item) => item.result === 'correct').length * 5;

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 05 · Caixa Misteriosa
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Três Objetos Ocultos
          </h2>
        </div>
        <span className="text-xs font-mono-code tabular-nums text-[#b6c4be]">
          Restantes: {remaining}
        </span>
      </div>

      {game.currentParticipantName ? (
        <div className="inset-card rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar
              name={game.currentParticipantName}
              photoUrl={game.currentParticipantPhoto}
              sizeClass="w-12 h-12"
            />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-bold">
                Participante da vez
              </p>
              <h3 className="font-display text-xl font-bold text-[#f7f2e6]">
                {game.currentParticipantName}
              </h3>
            </div>
          </div>
          <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
            {previewPoints} pts
          </strong>
        </div>
      ) : null}

      {game.status === 'active' && (
        <div className="space-y-2.5">
          {(game.objects || INITIAL_MYSTERY.objects).map((item, idx) => (
            <div
              key={idx}
              className="inset-card rounded-xl p-3.5 flex items-center justify-between gap-3"
            >
              <span className="font-semibold text-sm text-[#f7f2e6]">
                Objeto {idx + 1} (5 pts)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || game.confirmed}
                  onClick={() => updateObject(idx, 'correct')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    item.result === 'correct'
                      ? 'bg-[#48c78e] text-[#051613]'
                      : 'bg-white/10 text-[#f7f2e6] hover:bg-white/15'
                  }`}
                >
                  Acerto (+5)
                </button>
                <button
                  type="button"
                  disabled={busy || game.confirmed}
                  onClick={() => updateObject(idx, 'wrong')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    item.result === 'wrong'
                      ? 'bg-[#a62c38] text-white'
                      : 'bg-white/10 text-[#f7f2e6] hover:bg-white/15'
                  }`}
                >
                  Erro (0)
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={busy || game.confirmed}
            onClick={confirmScore}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
          >
            Confirmar pontuação no ranking
          </button>
        </div>
      )}

      {(game.status === 'idle' || game.status === 'completed') && (
        <button
          type="button"
          disabled={busy || remaining === 0}
          onClick={drawParticipant}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
        >
          {remaining === 0
            ? 'Todos já participaram desta prova'
            : 'Sortear participante'}
        </button>
      )}
    </section>
  );
};

interface PontinhosPanelProps {
  game: PontinhosState;
  participants: Participant[];
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  askConfirm: (dialog: Omit<ConfirmDialogState, 'open'>) => void;
}

export const PontinhosPanel: React.FC<PontinhosPanelProps> = ({
  game,
  participants,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
  askConfirm,
}) => {
  const [letterInput, setLetterInput] = useState('');
  const [customWord, setCustomWord] = useState('');
  const [customClue, setCustomClue] = useState('');

  function chooseWord(usedWords: string[] = []) {
    let available = PONTINHOS_WORDS.filter(
      (item) => !usedWords.includes(normalizePontinhos(item.word))
    );
    const resetUsed = available.length === 0;
    if (resetUsed) available = PONTINHOS_WORDS;
    const chosen = available[Math.floor(Math.random() * available.length)];
    return {
      ...chosen,
      usedWords: [
        ...(resetUsed ? [] : usedWords),
        normalizePontinhos(chosen.word),
      ],
    };
  }

  function pickNextParticipant(usedIds: string[] = []) {
    const eligible = drawParticipants.filter((p) => !usedIds.includes(p.id));
    if (!eligible.length) return null;
    const picked = eligible[Math.floor(Math.random() * eligible.length)];
    return { picked, drawnIds: [...usedIds, picked.id] };
  }

  async function startGame(useCustom = false) {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    const cleanWord = normalizePontinhos(customWord);
    if (useCustom && (cleanWord.length < 2 || !customClue.trim())) {
      setNotice('Informe uma palavra (mín. 2 letras) e a pista.');
      return;
    }
    setBusy(true);
    try {
      const nextP = pickNextParticipant([]);
      if (!nextP) throw new Error('Sem participantes elegíveis.');
      const wordObj = useCustom
        ? { word: cleanWord, clue: customClue.trim(), usedWords: [] }
        : chooseWord([]);

      await setDoc(doc(db, 'shows', 'jogo-dos-pontinhos'), {
        ...INITIAL_PONTINHOS,
        status: 'active',
        currentParticipantId: nextP.picked.id,
        currentParticipantName: nextP.picked.name,
        currentParticipantPhoto: nextP.picked.photoUrl || '',
        word: wordObj.word,
        clue: wordObj.clue,
        usedWords: wordObj.usedWords,
        drawnIds: nextP.drawnIds,
        updatedAt: serverTimestamp(),
      });
      if (useCustom) {
        setCustomWord('');
        setCustomClue('');
      }
      setNotice('Jogo dos Pontinhos iniciado!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao iniciar Pontinhos.');
    } finally {
      setBusy(false);
    }
  }

  async function recordLetter(rawLetter: string) {
    const key = normalizePontinhos(rawLetter.trim());
    if (key.length !== 1) {
      setNotice('Escolha apenas uma letra válida (A-Z).');
      return;
    }
    setBusy(true);
    try {
      let wasCorrect = false;
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'jogo-dos-pontinhos');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
          throw new Error('Não há rodada ativa.');
        }
        const g = snap.data() as PontinhosState;
        if (g.nextParticipantPending) {
          throw new Error('Sorteie o próximo participante antes de continuar.');
        }
        const selected = Array.isArray(g.selectedLetters) ? g.selectedLetters : [];
        const revealed = Array.isArray(g.revealedLetters) ? g.revealedLetters : [];
        if (selected.includes(key)) throw new Error('Essa letra já foi escolhida.');

        if (!normalizePontinhos(g.word).includes(key)) {
          tx.update(ref, {
            nextParticipantPending: true,
            selectedLetters: [...selected, key],
            lastResult: null,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        wasCorrect = true;
        const pid = g.currentParticipantId!;
        const ptsMap = { ...(g.participantPoints || {}) };
        ptsMap[pid] = Number(ptsMap[pid] || 0) + 2;
        const person = participants.find((p) => p.id === pid);

        tx.set(
          doc(db, 'scores', `pontinhos_${pid}`),
          {
            attraction: 'jogo-dos-pontinhos',
            participantId: pid,
            participantName: person?.name || g.currentParticipantName || 'Participante',
            points: Number(ptsMap[pid] || 0),
            confirmed: true,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        tx.update(ref, {
          revealedLetters: [...revealed, key],
          selectedLetters: [...selected, key],
          wordValue: Math.max(5, Number(g.wordValue || 10) - 1),
          participantPoints: ptsMap,
          lastResult: null,
          updatedAt: serverTimestamp(),
        });
      });
      setLetterInput('');
      setNotice(
        wasCorrect
          ? 'Letra correta! +2 pontos e o participante continua.'
          : 'Letra errada! Sorteie o próximo participante para passar a vez.'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar letra.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmWordGuess(correct: boolean) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'jogo-dos-pontinhos');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
          throw new Error('Não há jogo ativo.');
        }
        const g = snap.data() as PontinhosState;
        if (g.nextParticipantPending || g.wordRevealed) {
          throw new Error('Esta vez já foi encerrada. Sorteie o próximo participante.');
        }
        const pid = g.currentParticipantId!;
        const person = participants.find((p) => p.id === pid);
        const participantName = person?.name || g.currentParticipantName || 'Participante';
        const ptsMap = { ...(g.participantPoints || {}) };

        if (correct) {
          const remainingWordPts = Math.max(5, Number(g.wordValue ?? 10));
          const pointsBefore = Number(ptsMap[pid] || 0);
          const total = pointsBefore + remainingWordPts;
          ptsMap[pid] = total;

          tx.set(
            doc(db, 'scores', `pontinhos_${pid}`),
            {
              attraction: 'jogo-dos-pontinhos',
              participantId: pid,
              participantName,
              points: total,
              confirmed: true,
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );

          tx.update(ref, {
            participantPoints: ptsMap,
            wordRevealed: true,
            revealedLetters: [...new Set(normalizePontinhos(g.word).split(''))],
            nextParticipantPending: true,
            lastResult: {
              type: 'correct',
              participantId: pid,
              participantName,
              correctWord: g.word,
              pointsAwarded: remainingWordPts,
              totalPoints: total,
            },
            updatedAt: serverTimestamp(),
          });
        } else {
          ptsMap[pid] = 0;
          tx.set(
            doc(db, 'scores', `pontinhos_${pid}`),
            {
              attraction: 'jogo-dos-pontinhos',
              participantId: pid,
              participantName,
              points: 0,
              confirmed: true,
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
          const next = pickNextParticipant(g.drawnIds || []);
          tx.update(ref, {
            participantPoints: ptsMap,
            ...(next
              ? {
                  currentParticipantId: next.picked.id,
                  currentParticipantName: next.picked.name,
                  currentParticipantPhoto: next.picked.photoUrl || '',
                  drawnIds: next.drawnIds,
                }
              : { roundComplete: true }),
            nextParticipantPending: false,
            lastResult: {
              type: 'wrong',
              participantId: pid,
              participantName,
              pointsAwarded: 0,
              totalPoints: 0,
            },
            updatedAt: serverTimestamp(),
          });
        }
      });
      setNotice(
        correct
          ? 'Palavra acertada e revelada na TV!'
          : 'Palavra errada! Pontos do participante zerados e vez repassada.'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao processar palavra.');
    } finally {
      setBusy(false);
    }
  }

  async function drawNextParticipant() {
    setBusy(true);
    try {
      let noneLeft = false;
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'jogo-dos-pontinhos');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
          throw new Error('Não há rodada ativa.');
        }
        const g = snap.data() as PontinhosState;
        if (!g.nextParticipantPending) {
          throw new Error('Não há troca de participante pendente.');
        }
        const next = pickNextParticipant(g.drawnIds || []);
        if (!next) {
          noneLeft = true;
          tx.update(ref, {
            nextParticipantPending: false,
            roundComplete: true,
            updatedAt: serverTimestamp(),
          });
          return;
        }
        if (g.wordRevealed) {
          const w = chooseWord(g.usedWords || []);
          tx.update(ref, {
            currentParticipantId: next.picked.id,
            currentParticipantName: next.picked.name,
            currentParticipantPhoto: next.picked.photoUrl || '',
            drawnIds: next.drawnIds,
            word: w.word,
            clue: w.clue,
            usedWords: w.usedWords,
            revealedLetters: [],
            selectedLetters: [],
            wordValue: 10,
            wordRevealed: false,
            nextParticipantPending: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(ref, {
            currentParticipantId: next.picked.id,
            currentParticipantName: next.picked.name,
            currentParticipantPhoto: next.picked.photoUrl || '',
            drawnIds: next.drawnIds,
            nextParticipantPending: false,
            updatedAt: serverTimestamp(),
          });
        }
      });
      setNotice(
        noneLeft
          ? 'Todos já participaram! Encerre a prova para finalizar.'
          : 'Próximo participante sorteado!'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear próximo.');
    } finally {
      setBusy(false);
    }
  }

  function finishPontinhos() {
    askConfirm({
      title: 'Encerrar Jogo dos Pontinhos?',
      message:
        'As pontuações acumuladas de todos os participantes serão consolidadas sem duplicidade no ranking.',
      confirmLabel: 'Encerrar e confirmar',
      onConfirm: async () => {
        setBusy(true);
        try {
          await runTransaction(db, async (tx) => {
            const ref = doc(db, 'shows', 'jogo-dos-pontinhos');
            const snap = await tx.get(ref);
            if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
              throw new Error('Não há jogo ativo.');
            }
            const g = snap.data() as PontinhosState;
            Object.entries(g.participantPoints || {}).forEach(([pid, pts]) => {
              const person = participants.find((p) => p.id === pid);
              tx.set(
                doc(db, 'scores', `pontinhos_${pid}`),
                {
                  attraction: 'jogo-dos-pontinhos',
                  participantId: pid,
                  participantName: person?.name || 'Participante',
                  points: Number(pts) || 0,
                  confirmed: true,
                  createdAt: serverTimestamp(),
                },
                { merge: true }
              );
            });
            tx.update(ref, {
              status: 'completed',
              confirmed: true,
              updatedAt: serverTimestamp(),
            });
          });
          setNotice('Jogo dos Pontinhos encerrado sem duplicidade no ranking!');
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao encerrar.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 06 · Jogo dos Pontinhos
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Descoberta de Palavra
          </h2>
        </div>
        {game.status === 'active' && (
          <span className="font-mono-code tabular-nums text-sm font-bold text-[#f0d58b]">
            Vale {Number(game.wordValue || 10)} pts
          </span>
        )}
      </div>

      {game.status === 'idle' && (
        <div className="space-y-4">
          <button
            type="button"
            disabled={busy || !drawParticipants.length}
            onClick={() => startGame(false)}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
          >
            Sortear palavra do banco (50 palavras) e iniciar
          </button>

          <div className="inset-card rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#b6c4be]">
              Ou informe palavra e dica personalizada:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={customWord}
                onChange={(e) => setCustomWord(e.target.value)}
                placeholder="Palavra (ex.: BÚSSOLA)"
                className="rounded-xl bg-[#051613] border border-white/15 px-3 py-2 text-sm text-[#f7f2e6]"
              />
              <input
                type="text"
                value={customClue}
                onChange={(e) => setCustomClue(e.target.value)}
                placeholder="Dica exibida na TV"
                className="rounded-xl bg-[#051613] border border-white/15 px-3 py-2 text-sm text-[#f7f2e6]"
              />
            </div>
            <button
              type="button"
              disabled={busy || !drawParticipants.length}
              onClick={() => startGame(true)}
              className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
            >
              Iniciar com palavra personalizada
            </button>
          </div>
        </div>
      )}

      {game.status === 'active' && (
        <div className="space-y-4">
          <div className="inset-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                name={game.currentParticipantName}
                photoUrl={game.currentParticipantPhoto}
                sizeClass="w-11 h-11"
              />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-bold">
                  Participante da vez ·{' '}
                  {Number(game.participantPoints?.[game.currentParticipantId || ''] || 0)} pts nesta prova
                </p>
                <p className="font-bold text-base text-[#f7f2e6]">
                  {game.currentParticipantName}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#b6c4be]">
                Palavra oculta (só Admin)
              </p>
              <strong className="font-mono-code tracking-widest text-base text-[#f0d58b]">
                {game.word}
              </strong>
            </div>
          </div>

          <p className="text-xs text-[#c8d4ce]">
            Pista na TV: <em>{game.clue}</em>
          </p>

          <div className="flex flex-wrap gap-1.5">
            {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ltr) => {
              const selected = (game.selectedLetters || []).includes(ltr);
              const revealed = (game.revealedLetters || []).includes(ltr);
              return (
                <button
                  key={ltr}
                  type="button"
                  disabled={busy || selected || game.nextParticipantPending}
                  onClick={() => recordLetter(ltr)}
                  className={`w-8 h-8 rounded-lg font-mono-code text-xs font-bold cursor-pointer transition-colors ${
                    revealed
                      ? 'bg-[#48c78e] text-[#051613]'
                      : selected
                        ? 'bg-[#a62c38]/40 text-white/60'
                        : 'bg-[#071915] border border-white/15 text-[#f7f2e6] hover:border-[#d8b45a]'
                  } disabled:cursor-not-allowed`}
                >
                  {ltr}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={1}
              value={letterInput}
              onChange={(e) => setLetterInput(e.target.value)}
              placeholder="Ou digite 1 letra"
              className="w-40 rounded-xl bg-[#071915] border border-white/15 px-3 py-2 text-sm text-[#f7f2e6]"
            />
            <button
              type="button"
              disabled={busy || !letterInput.trim() || game.nextParticipantPending}
              onClick={() => recordLetter(letterInput)}
              className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-[#f7f2e6] hover:bg-white/15 cursor-pointer disabled:opacity-45"
            >
              Registrar letra
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || game.nextParticipantPending || game.wordRevealed}
              onClick={() => confirmWordGuess(true)}
              className="py-2.5 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer disabled:opacity-45"
            >
              Acertou / Revelar palavra (+{Number(game.wordValue ?? 10)} pts)
            </button>
            <button
              type="button"
              disabled={busy || game.nextParticipantPending || game.wordRevealed}
              onClick={() => confirmWordGuess(false)}
              className="py-2.5 rounded-xl bg-[#a62c38] text-white font-bold text-sm hover:bg-[#be3644] cursor-pointer disabled:opacity-45"
            >
              Errou palavra inteira (Zera pontos)
            </button>
          </div>

          {game.nextParticipantPending && (
            <button
              type="button"
              disabled={busy}
              onClick={drawNextParticipant}
              className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer"
            >
              Sortear próximo participante
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={finishPontinhos}
            className="w-full py-2.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
          >
            Encerrar Jogo dos Pontinhos
          </button>
        </div>
      )}

      {game.status === 'completed' && (
        <div className="inset-card rounded-xl p-4 text-center space-y-3">
          <p className="text-sm text-[#48c78e] font-bold">
            Jogo dos Pontinhos encerrado e confirmado no ranking!
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => startGame(false)}
            className="px-4 py-2.5 rounded-xl bg-[#d8b45a] text-[#051613] text-xs font-bold cursor-pointer"
          >
            Iniciar nova partida completa
          </button>
        </div>
      )}
    </section>
  );
};

interface ArtistPanelProps {
  game: ArtistState;
  artistSecret: { artistName?: string; category?: string };
  artistBank: ArtistBankItem[];
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export const ArtistPanel: React.FC<ArtistPanelProps> = ({
  game,
  artistSecret,
  artistBank,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  const effectiveBank = artistBank.length === 30 ? artistBank : DEFAULT_ARTIST_BANK;

  async function importBankJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text());
      const artists = Array.isArray(parsed) ? parsed : parsed.artists;
      if (!Array.isArray(artists) || artists.length !== 30) {
        throw new Error('O arquivo precisa conter exatamente 30 artistas.');
      }
      await setDoc(doc(db, 'private', 'artist-bank'), {
        artists,
        updatedAt: serverTimestamp(),
      });
      setNotice('Banco privado importado com sucesso (30 artistas).');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Arquivo inválido.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function startRound() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    setBusy(true);
    try {
      const usedIds = game.usedArtistIds || [];
      let available = effectiveBank.filter((a) => !usedIds.includes(a.id));
      let nextUsed = usedIds;
      if (!available.length) {
        available = effectiveBank;
        nextUsed = [];
      }
      const picked = available[Math.floor(Math.random() * available.length)];
      const contestants = drawParticipants.map((p) => ({
        id: p.id,
        name: p.name,
        photoUrl: p.photoUrl || '',
      }));
      const roundOrder = shuffleList(contestants.map((p) => p.id));
      const first = contestants.find((p) => p.id === roundOrder[0])!;

      const batch = writeBatch(db);
      batch.set(doc(db, 'shows', 'artista-misterioso'), {
        ...INITIAL_ARTIST,
        status: 'active',
        currentParticipantId: first.id,
        currentParticipantName: first.name,
        currentParticipantPhoto: first.photoUrl,
        contestants,
        roundOrder,
        round: 1,
        turnIndex: 0,
        drawnIds: roundOrder,
        image: picked.image,
        usedArtistIds: [...nextUsed, picked.id],
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'private', 'artist-misterioso'), {
        artistName: picked.name,
        artistId: picked.id,
        category: picked.category,
        image: picked.image,
        credit: picked.credit,
        license: picked.license,
        source: picked.source,
        licenseUrl: picked.licenseUrl,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setNotice('Artista sorteado! Rodada 1 iniciada.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao iniciar Artista Misterioso.');
    } finally {
      setBusy(false);
    }
  }

  async function revealSquare(index: number) {
    if (busy || game.status !== 'active') return;
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'artista-misterioso');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active') {
          throw new Error('Não há imagem ativa.');
        }
        const revealed = Array.isArray(snap.data().revealedSquares)
          ? snap.data().revealedSquares
          : [];
        if (revealed.includes(index)) return;
        const nextRevealed = [...revealed, index];
        tx.update(ref, {
          revealedSquares: nextRevealed,
          points: Math.max(3, 10 - nextRevealed.length),
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao revelar quadrado.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmGuess(correct: boolean) {
    if (busy || game.status !== 'active') return;
    setBusy(true);
    try {
      let msg = '';
      const scoreRef = doc(collection(db, 'scores'));
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'artista-misterioso');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active') {
          throw new Error('Não há imagem ativa.');
        }
        const g = snap.data() as ArtistState;
        const order = g.roundOrder || [];
        const contestants = g.contestants || [];
        const round = Math.max(1, Number(g.round || 1));
        const turnIndex = Number(g.turnIndex || 0);

        if (correct) {
          const awarded = Math.max(3, Number(g.points || 10));
          tx.set(scoreRef, {
            attraction: 'artista-misterioso',
            participantId: g.currentParticipantId,
            participantName: g.currentParticipantName,
            points: awarded,
            confirmed: true,
            createdAt: serverTimestamp(),
          });
          tx.update(ref, {
            status: 'completed',
            confirmed: true,
            noWinner: false,
            revealedSquares: Array.from({ length: 36 }, (_, i) => i),
            winnerId: g.currentParticipantId,
            winnerName: g.currentParticipantName,
            awardedPoints: awarded,
            updatedAt: serverTimestamp(),
          });
          msg = `ACERTOU! ${awarded} pontos enviados ao ranking.`;
          return;
        }

        const nextIndex = turnIndex + 1;
        if (nextIndex < order.length) {
          const next = contestants.find((p) => p.id === order[nextIndex])!;
          tx.update(ref, {
            currentParticipantId: next.id,
            currentParticipantName: next.name,
            currentParticipantPhoto: next.photoUrl || '',
            turnIndex: nextIndex,
            updatedAt: serverTimestamp(),
          });
          msg = `ERROU! Próximo participante: ${next.name}.`;
          return;
        }

        if (round < 3) {
          const revealed = Array.isArray(g.revealedSquares) ? [...g.revealedSquares] : [];
          const available = shuffleList(
            Array.from({ length: 36 }, (_, i) => i).filter((i) => !revealed.includes(i))
          );
          const nextRevealed = [...revealed, ...available.slice(0, 2)];
          const nextOrder = [...order].reverse();
          const firstNext = contestants.find((p) => p.id === nextOrder[0])!;
          tx.update(ref, {
            revealedSquares: nextRevealed,
            points: Math.max(3, 10 - nextRevealed.length),
            round: round + 1,
            roundOrder: nextOrder,
            turnIndex: 0,
            currentParticipantId: firstNext.id,
            currentParticipantName: firstNext.name,
            currentParticipantPhoto: firstNext.photoUrl || '',
            updatedAt: serverTimestamp(),
          });
          msg = `Rodada ${round} encerrada sem acerto. 2 quadrados revelados. Começa a rodada ${round + 1}.`;
          return;
        }

        tx.update(ref, {
          status: 'completed',
          confirmed: true,
          noWinner: true,
          winnerId: null,
          winnerName: '',
          awardedPoints: 0,
          updatedAt: serverTimestamp(),
        });
        msg = 'Ninguém acertou nas 3 rodadas. Imagem encerrada sem pontuação.';
      });
      setNotice(msg);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar palpite.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 08 · Artista Misterioso
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Grade 6×6 (Quem Sou Eu?)
          </h2>
        </div>
        <label className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-semibold text-[#f7f2e6] flex items-center gap-1.5 cursor-pointer hover:bg-white/10">
          <Upload className="w-3.5 h-3.5 text-[#d8b45a]" />
          <span>Importar JSON (opcional)</span>
          <input type="file" accept=".json,application/json" onChange={importBankJson} className="hidden" />
        </label>
      </div>

      {game.status === 'active' && (
        <div className="space-y-4">
          <div className="inset-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-bold">
                Rodada {game.round} de 3 · Vez {game.turnIndex + 1}/{game.roundOrder.length}
              </p>
              <h3 className="font-display text-xl font-bold text-[#f7f2e6]">
                {game.currentParticipantName}
              </h3>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#b6c4be]">
                Segredo (somente Admin)
              </p>
              <strong className="text-base text-[#f0d58b]">
                {artistSecret.artistName || 'Carregando...'}
              </strong>
              <p className="text-xs text-[#9fb1aa]">{artistSecret.category}</p>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1.5 max-w-sm mx-auto">
            {Array.from({ length: 36 }, (_, idx) => {
              const row = Math.floor(idx / 6);
              const col = idx % 6;
              const open = (game.revealedSquares || []).includes(idx);
              const code = 'ABCDEF'[col] + (row + 1);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || open}
                  onClick={() => revealSquare(idx)}
                  className={`aspect-square rounded-lg border text-xs font-mono-code font-bold cursor-pointer ${
                    open
                      ? 'border-[#48c78e] bg-[#48c78e]/20 text-[#9bf0c9]'
                      : 'border-[#d8b45a]/40 bg-[#071915] text-[#f0d58b] hover:bg-[#d8b45a]/20'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmGuess(true)}
              className="py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
            >
              Acertou! (+{Math.max(3, Number(game.points || 10))} pts)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmGuess(false)}
              className="py-3 rounded-xl bg-[#a62c38] text-white font-bold text-sm hover:bg-[#be3644] cursor-pointer"
            >
              Errou / Passar vez
            </button>
          </div>
        </div>
      )}

      {(game.status === 'idle' || game.status === 'completed') && (
        <div className="space-y-3">
          {game.status === 'completed' && (
            <div className="inset-card rounded-xl p-4 text-sm text-[#f0d58b] font-semibold text-center">
              {game.noWinner
                ? 'Imagem encerrada sem vencedor.'
                : `${game.winnerName} acertou e conquistou ${game.awardedPoints} pontos!`}
            </div>
          )}
          <button
            type="button"
            disabled={busy || !drawParticipants.length}
            onClick={startRound}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
          >
            Sortear novo artista e iniciar 3 rodadas
          </button>
        </div>
      )}
    </section>
  );
};

interface PoolPanelProps {
  game: PoolState;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export const PoolPanel: React.FC<PoolPanelProps> = ({
  game,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  async function drawParticipant() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'sinuca');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as PoolState) : INITIAL_POOL;
        if (current.status === 'active' && !current.confirmed) {
          throw new Error('Registre e confirme as cinco tentativas antes de sortear o próximo.');
        }
        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const eligible = drawParticipants.filter((p) => !used.includes(p.id));
        if (!eligible.length) {
          throw new Error('Todos os participantes já jogaram a Sinuca.');
        }
        const picked = eligible[Math.floor(Math.random() * eligible.length)];
        tx.set(ref, {
          ...INITIAL_POOL,
          status: 'active',
          currentParticipantId: picked.id,
          currentParticipantName: picked.name,
          currentParticipantPhoto: picked.photoUrl || '',
          drawnIds: [...used, picked.id],
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Participante sorteado para a Sinuca!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear.');
    } finally {
      setBusy(false);
    }
  }

  async function recordAttempt(result: 'correct' | 'wrong') {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'sinuca');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
          throw new Error('Não há partida ativa.');
        }
        const attempts = Array.isArray(snap.data().attempts)
          ? snap.data().attempts
          : [];
        if (attempts.length >= 5) throw new Error('As 5 tentativas já foram registradas.');
        tx.update(ref, {
          attempts: [...attempts, { result, points: result === 'correct' ? 3 : 0 }],
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar tacada.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmScore() {
    const attempts = game.attempts || [];
    if (!game.currentParticipantId || game.confirmed || attempts.length !== 5) {
      setNotice('Registre exatamente cinco tentativas antes de confirmar.');
      return;
    }
    const pts = attempts.filter((a) => a.result === 'correct').length * 3;
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'sinuca');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().confirmed || snap.data().status !== 'active') {
          throw new Error('Esta rodada já foi confirmada.');
        }
        const current = snap.data() as PoolState;
        const total =
          (current.attempts || []).filter((a) => a.result === 'correct').length * 3;
        tx.set(doc(collection(db, 'scores')), {
          attraction: 'sinuca',
          participantId: current.currentParticipantId,
          participantName: current.currentParticipantName,
          attempts: current.attempts,
          correctAttempts: (current.attempts || []).filter((a) => a.result === 'correct').length,
          points: total,
          confirmed: true,
          createdAt: serverTimestamp(),
        });
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          points: total,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice(`Sinuca confirmada: ${pts} pontos enviados ao ranking!`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar Sinuca.');
    } finally {
      setBusy(false);
    }
  }

  const remaining = drawParticipants.filter(
    (p) => !(game.drawnIds || []).includes(p.id)
  ).length;
  const attempts = game.attempts || [];
  const partialPoints = attempts.filter((a) => a.result === 'correct').length * 3;

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 10 · Sinuca
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Cinco Tentativas
          </h2>
        </div>
        <span className="text-xs font-mono-code tabular-nums text-[#b6c4be]">
          Restantes: {remaining}
        </span>
      </div>

      {game.currentParticipantName && (
        <div className="inset-card rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar
              name={game.currentParticipantName}
              photoUrl={game.currentParticipantPhoto}
              sizeClass="w-12 h-12"
            />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-bold">
                Participante na mesa · {attempts.length}/5 tacadas
              </p>
              <h3 className="font-display text-xl font-bold text-[#f7f2e6]">
                {game.currentParticipantName}
              </h3>
            </div>
          </div>
          <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
            {partialPoints} pts
          </strong>
        </div>
      )}

      {game.status === 'active' && (
        <div className="space-y-4">
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 5 }, (_, i) => {
              const att = attempts[i];
              return (
                <div
                  key={i}
                  className={`rounded-xl border p-2.5 text-center text-xs font-bold ${
                    att?.result === 'correct'
                      ? 'bg-[#48c78e]/20 border-[#48c78e]/50 text-[#9bf0c9]'
                      : att?.result === 'wrong'
                        ? 'bg-[#a62c38]/20 border-[#a62c38]/50 text-[#ffb3ba]'
                        : 'bg-[#071915] border-white/10 text-[#b6c4be]'
                  }`}
                >
                  <div>T{i + 1}</div>
                  <div className="mt-1">
                    {att?.result === 'correct'
                      ? '+3'
                      : att?.result === 'wrong'
                        ? '0'
                        : '—'}
                  </div>
                </div>
              );
            })}
          </div>

          {attempts.length < 5 ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => recordAttempt('correct')}
                className="py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
              >
                Encaçapou (+3 pts)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => recordAttempt('wrong')}
                className="py-3 rounded-xl bg-[#a62c38] text-white font-bold text-sm hover:bg-[#be3644] cursor-pointer"
              >
                Errou (0 pts)
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy || game.confirmed}
              onClick={confirmScore}
              className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer"
            >
              Confirmar 5 tentativas no ranking ({partialPoints} pts)
            </button>
          )}
        </div>
      )}

      {(game.status === 'idle' || game.status === 'completed') && (
        <button
          type="button"
          disabled={busy || remaining === 0}
          onClick={drawParticipant}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
        >
          {remaining === 0
            ? 'Todos já jogaram Sinuca'
            : 'Sortear participante para a Sinuca'}
        </button>
      )}
    </section>
  );
};
