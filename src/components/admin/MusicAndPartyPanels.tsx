import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileText, Pause, Play, RotateCcw } from 'lucide-react';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../firebase';
import {
  INITIAL_CONTINUE,
  INITIAL_DANCE,
  INITIAL_KARAOKE,
} from '../../data/initialStates';
import { shuffleList } from '../../data/roster';
import type {
  AttractionId,
  ContinueState,
  DanceState,
  KaraokeState,
  Participant,
  TvViewMode,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';
import type { ConfirmDialogState } from '../common/ConfirmActionModal';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface KaraokePanelProps {
  game: KaraokeState;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  setOnAir: (id: AttractionId) => Promise<void>;
  setTvDisplay: (view: TvViewMode) => Promise<void>;
  askConfirm: (dialog: Omit<ConfirmDialogState, 'open'>) => void;
}

export const KaraokePanel: React.FC<KaraokePanelProps> = ({
  game,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
  setOnAir,
  setTvDisplay,
  askConfirm,
}) => {
  const [speechText, setSpeechText] = useState(() => {
    try {
      return localStorage.getItem('natal-show-2026-opening-speech') || '';
    } catch {
      return '';
    }
  });
  const [speechFile, setSpeechFile] = useState(() => {
    try {
      return localStorage.getItem('natal-show-2026-opening-speech-file') || '';
    } catch {
      return '';
    }
  });
  const [reading, setReading] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 3>(1);
  const [speechOpen, setSpeechOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      if (speechText) localStorage.setItem('natal-show-2026-opening-speech', speechText);
      else localStorage.removeItem('natal-show-2026-opening-speech');
      if (speechFile) localStorage.setItem('natal-show-2026-opening-speech-file', speechFile);
      else localStorage.removeItem('natal-show-2026-opening-speech-file');
    } catch {
      // ignore storage quota errors
    }
  }, [speechText, speechFile]);

  useEffect(() => {
    if (!reading) return;
    const el = scrollRef.current;
    if (!el) return;
    const timer = window.setInterval(() => {
      el.scrollTop += speed;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 3) {
        window.clearInterval(timer);
        setReading(false);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [reading, speed, speechText]);

  async function handleSpeechUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const ext = file.name.toLowerCase().split('.').pop();
      let extracted = '';
      if (ext === 'txt') {
        extracted = await file.text();
      } else if (ext === 'pdf') {
        const data = new Uint8Array(await file.arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        const pages: string[] = [];
        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
          const page = await pdf.getPage(pageNo);
          const content = await page.getTextContent();
          let line = '';
          const lines: string[] = [];
          for (const item of content.items) {
            if (!('str' in item)) continue;
            line += `${item.str} `;
            if (item.hasEOL) {
              lines.push(line.trim());
              line = '';
            }
          }
          if (line.trim()) lines.push(line.trim());
          pages.push(lines.join('\n'));
        }
        extracted = pages.join('\n\n');
      } else {
        throw new Error('Selecione um arquivo PDF ou TXT.');
      }

      if (!extracted.trim()) {
        throw new Error('Não encontrei texto extraível nesse arquivo.');
      }

      setSpeechText(extracted.trim());
      setSpeechFile(file.name);
      setReading(false);
      setSpeechOpen(true);
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      setNotice('Discurso de abertura carregado!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao ler o arquivo.');
    } finally {
      input.value = '';
    }
  }

  async function drawParticipant() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'karaoke');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as KaraokeState) : INITIAL_KARAOKE;
        if (current.roundComplete) {
          throw new Error('O Karaokê já foi encerrado. Autorize uma nova rodada se desejar repetir.');
        }
        if (current.status === 'active' && !current.confirmed) {
          throw new Error('Finalize a apresentação atual antes de sortear novamente.');
        }
        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const eligible = drawParticipants.filter((p) => !used.includes(p.id));
        if (!eligible.length) {
          throw new Error('Todos os participantes já participaram.');
        }
        const picked = eligible[Math.floor(Math.random() * eligible.length)];
        tx.set(ref, {
          ...INITIAL_KARAOKE,
          status: 'active',
          currentParticipantId: picked.id,
          currentParticipantName: picked.name,
          currentParticipantPhoto: picked.photoUrl || '',
          drawnIds: [...used, picked.id],
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Participante sorteado para o Karaokê!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear.');
    } finally {
      setBusy(false);
    }
  }

  async function openVoting() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'karaoke');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed) {
          throw new Error('Não há apresentação ativa para abrir a votação.');
        }
        if (snap.data().votingOpen) throw new Error('A votação já está aberta.');
        tx.update(ref, { votingOpen: true, updatedAt: serverTimestamp() });
      });
      setNotice('Votação aberta! Plateia pode levantar as placas.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao abrir votação.');
    } finally {
      setBusy(false);
    }
  }

  async function changeVotes(field: 'votes5' | 'votes1', delta: number) {
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'karaoke');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().confirmed || !snap.data().votingOpen) {
          throw new Error('A votação ainda não foi aberta.');
        }
        const next = Math.max(0, Number(snap.data()[field] || 0) + delta);
        tx.update(ref, { [field]: next, updatedAt: serverTimestamp() });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao registrar placa.');
    }
  }

  async function confirmScore() {
    if (!game.currentParticipantId || game.confirmed || !game.votingOpen) return;
    if (Number(game.votes5 || 0) + Number(game.votes1 || 0) === 0) {
      setNotice('Nenhuma placa registrada. Use Encerrar sem pontuação.');
      return;
    }
    setBusy(true);
    let finalRound = false;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'karaoke');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().confirmed) {
          throw new Error('Esta pontuação já foi confirmada.');
        }
        const g = snap.data() as KaraokeState;
        if (g.status !== 'active' || !g.votingOpen) {
          throw new Error('Abra a votação antes de confirmar.');
        }
        const v5 = Number(g.votes5 || 0);
        const v1 = Number(g.votes1 || 0);
        if (v5 + v1 === 0) throw new Error('Nenhuma placa registrada.');

        tx.set(doc(collection(db, 'scores')), {
          attraction: 'karaoke',
          participantId: g.currentParticipantId,
          participantName: g.currentParticipantName,
          votes5: v5,
          votes1: v1,
          points: v5 * 5 + v1,
          confirmed: true,
          createdAt: serverTimestamp(),
        });

        const used = Array.isArray(g.drawnIds) ? g.drawnIds : [];
        finalRound =
          drawParticipants.length > 0 &&
          drawParticipants.every((p) => used.includes(p.id));
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          roundComplete: finalRound,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice(
        finalRound
          ? 'Todos os participantes concluíram o Karaokê!'
          : 'Pontuação do Karaokê confirmada no ranking!'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar.');
    } finally {
      setBusy(false);
    }
  }

  async function skipNoVotes() {
    setBusy(true);
    let finalRound = false;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'karaoke');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Rodada não encontrada.');
        const g = snap.data() as KaraokeState;
        if (g.status !== 'active' || g.confirmed || !g.votingOpen) {
          throw new Error('Não há votação aberta.');
        }
        if (Number(g.votes5 || 0) + Number(g.votes1 || 0) > 0) {
          throw new Error('Já existem placas registradas.');
        }
        const used = Array.isArray(g.drawnIds) ? g.drawnIds : [];
        finalRound =
          drawParticipants.length > 0 &&
          drawParticipants.every((p) => used.includes(p.id));
        tx.update(ref, {
          confirmed: true,
          skipped: true,
          status: 'completed',
          roundComplete: finalRound,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice(
        finalRound
          ? 'Todos os participantes concluíram o Karaokê!'
          : 'Apresentação encerrada sem pontuação.'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao encerrar.');
    } finally {
      setBusy(false);
    }
  }

  function finishAndAdvance() {
    if (!game.roundComplete) {
      setNotice('Conclua a participação de todos antes de encerrar o Karaokê.');
      return;
    }
    askConfirm({
      title: 'Avançar para Continue Cantando?',
      message:
        'O Karaokê Show será concluído preservando todo o histórico e pontuações, e a TV exibirá a apresentação do Continue Cantando.',
      confirmLabel: 'Encerrar e avançar',
      onConfirm: async () => {
        setBusy(true);
        try {
          await setOnAir('continue');
          await setTvDisplay('presentation');
          setNotice('Continue Cantando iniciado!');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function authorizeNewRound() {
    askConfirm({
      title: 'Autorizar nova rodada do Karaokê?',
      message:
        'Todos os participantes elegíveis voltarão a ficar disponíveis para sorteio, preservando as pontuações anteriores.',
      confirmLabel: 'Autorizar nova rodada',
      onConfirm: async () => {
        setBusy(true);
        try {
          await setDoc(doc(db, 'shows', 'karaoke'), {
            ...INITIAL_KARAOKE,
            drawnIds: [],
            roundComplete: false,
            updatedAt: serverTimestamp(),
          });
          setNotice('Nova rodada do Karaokê autorizada.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const totalPreview = Number(game.votes5 || 0) * 5 + Number(game.votes1 || 0);
  const remaining = drawParticipants.filter(
    (p) => !(game.drawnIds || []).includes(p.id)
  ).length;

  return (
    <div className="space-y-5">
      <section className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              Abertura da Noite
            </p>
            <h3 className="font-display text-lg font-bold text-[#f7f2e6]">
              Teleprompter do Discurso de Abertura
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f7f2e6] flex items-center gap-1.5 cursor-pointer">
              <FileText className="w-3.5 h-3.5 text-[#d8b45a]" />
              <span>PDF / TXT</span>
              <input
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                onChange={handleSpeechUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setSpeechOpen((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-semibold text-[#f0d58b] cursor-pointer"
            >
              {speechOpen ? 'Recolher' : 'Abrir'}
            </button>
          </div>
        </div>

        {speechOpen && (
          <div className="mt-4 space-y-3">
            <textarea
              value={speechText}
              onChange={(e) => setSpeechText(e.target.value)}
              rows={3}
              placeholder="Cole aqui o discurso de abertura ou carregue um arquivo PDF/TXT acima..."
              className="w-full rounded-xl bg-[#071915] border border-white/15 p-3 text-sm text-[#f7f2e6]"
            />
            {speechText && (
              <>
                <div
                  ref={scrollRef}
                  className="h-32 overflow-y-auto rounded-xl bg-[#051613] border border-[#d8b45a]/35 p-4 text-base font-display leading-relaxed text-[#f7f2e6]"
                >
                  <div className="pb-12 whitespace-pre-wrap">{speechText}</div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setReading((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d8b45a] text-[#051613] font-bold text-xs cursor-pointer"
                    >
                      {reading ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{reading ? 'Pausar' : 'Ler'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReading(false);
                        if (scrollRef.current) scrollRef.current.scrollTop = 0;
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-[#f7f2e6] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reiniciar</span>
                    </button>
                  </div>
                  <div className="flex gap-1">
                    {([1, 2, 3] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={`px-2 py-1 rounded text-xs font-mono-code font-bold cursor-pointer ${
                          speed === s ? 'bg-[#d8b45a] text-[#051613]' : 'bg-white/10 text-[#f7f2e6]'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
              Atração 01 · Karaokê Show
            </p>
            <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
              Palco e Votação por Placas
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
                  No palco agora
                </p>
                <h3 className="font-display text-xl font-bold text-[#f7f2e6]">
                  {game.currentParticipantName}
                </h3>
              </div>
            </div>
            <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
              {totalPreview} pts
            </strong>
          </div>
        )}

        {game.status === 'active' && !game.votingOpen && (
          <button
            type="button"
            disabled={busy}
            onClick={openVoting}
            className="w-full py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
          >
            Abrir votação da plateia
          </button>
        )}

        {game.status === 'active' && game.votingOpen && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="inset-card rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#b6c4be]">Placas de 5 pontos</p>
                  <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
                    {Number(game.votes5 || 0)}
                  </strong>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy || Number(game.votes5 || 0) <= 0}
                    onClick={() => changeVotes('votes5', -1)}
                    className="w-10 h-10 rounded-lg bg-white/10 text-lg font-bold cursor-pointer disabled:opacity-40"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeVotes('votes5', 1)}
                    className="w-10 h-10 rounded-lg bg-[#d8b45a] text-[#051613] text-lg font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="inset-card rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#b6c4be]">Placas de 1 ponto</p>
                  <strong className="font-mono-code tabular-nums text-2xl text-[#f0d58b]">
                    {Number(game.votes1 || 0)}
                  </strong>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy || Number(game.votes1 || 0) <= 0}
                    onClick={() => changeVotes('votes1', -1)}
                    className="w-10 h-10 rounded-lg bg-white/10 text-lg font-bold cursor-pointer disabled:opacity-40"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeVotes('votes1', 1)}
                    className="w-10 h-10 rounded-lg bg-[#d8b45a] text-[#051613] text-lg font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy || totalPreview === 0}
                onClick={confirmScore}
                className="py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
              >
                Confirmar {totalPreview} pontos
              </button>
              <button
                type="button"
                disabled={busy || totalPreview > 0}
                onClick={skipNoVotes}
                className="py-3 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer disabled:opacity-45"
              >
                Encerrar sem pontuação
              </button>
            </div>
          </div>
        )}

        {(game.status === 'idle' || game.status === 'completed') && !game.roundComplete && (
          <button
            type="button"
            disabled={busy || remaining === 0}
            onClick={drawParticipant}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
          >
            Sortear próximo participante
          </button>
        )}

        {game.roundComplete && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={finishAndAdvance}
              className="py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
            >
              Encerrar Karaokê e ir para Continue Cantando
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={authorizeNewRound}
              className="py-3 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
            >
              Autorizar nova rodada do Karaokê
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

interface ContinuePanelProps {
  game: ContinueState;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  setOnAir: (id: AttractionId) => Promise<void>;
  setTvDisplay: (view: TvViewMode) => Promise<void>;
  askConfirm: (dialog: Omit<ConfirmDialogState, 'open'>) => void;
}

export const ContinuePanel: React.FC<ContinuePanelProps> = ({
  game,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
  setOnAir,
  setTvDisplay,
  askConfirm,
}) => {
  async function drawParticipant() {
    if (!drawParticipants.length) {
      setNotice('Cadastre participantes antes do sorteio.');
      return;
    }
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'continue-cantando');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as ContinueState) : INITIAL_CONTINUE;
        if (current.roundComplete) {
          throw new Error('Continue Cantando já foi concluído.');
        }
        if (current.status === 'active' && !current.confirmed) {
          throw new Error('Finalize as três músicas antes de sortear novamente.');
        }
        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const eligible = drawParticipants.filter((p) => !used.includes(p.id));
        if (!eligible.length) {
          throw new Error('Todos os participantes já cantaram.');
        }
        const picked = eligible[Math.floor(Math.random() * eligible.length)];
        tx.set(ref, {
          ...INITIAL_CONTINUE,
          status: 'active',
          currentParticipantId: picked.id,
          currentParticipantName: picked.name,
          currentParticipantPhoto: picked.photoUrl || '',
          drawnIds: [...used, picked.id],
          songs: INITIAL_CONTINUE.songs,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Participante sorteado para Continue Cantando!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear.');
    } finally {
      setBusy(false);
    }
  }

  async function updateSong(index: number, result: 'correct' | 'wrong') {
    const nextSongs = (game.songs || INITIAL_CONTINUE.songs).map((song, i) =>
      i === index ? { result } : song
    );
    try {
      await setDoc(
        doc(db, 'shows', 'continue-cantando'),
        { songs: nextSongs, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao atualizar música.');
    }
  }

  async function confirmScore() {
    const songs = game.songs || [];
    if (
      !game.currentParticipantId ||
      game.confirmed ||
      songs.length !== 3 ||
      songs.some((s) => !['correct', 'wrong'].includes(s.result))
    ) {
      setNotice('Registre acerto ou erro nas três músicas antes de confirmar.');
      return;
    }
    setBusy(true);
    let finalRound = false;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'continue-cantando');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Rodada não encontrada.');
        const g = snap.data() as ContinueState;
        if (g.status !== 'active' || g.confirmed || !g.currentParticipantId) {
          throw new Error('Esta rodada já foi confirmada.');
        }
        const correct = (g.songs || []).filter((s) => s.result === 'correct').length;
        const points = correct * 3;
        tx.set(doc(collection(db, 'scores')), {
          attraction: 'continue-cantando',
          participantId: g.currentParticipantId,
          participantName: g.currentParticipantName,
          songs: g.songs,
          correctAnswers: correct,
          points,
          confirmed: true,
          createdAt: serverTimestamp(),
        });
        const used = Array.isArray(g.drawnIds) ? g.drawnIds : [];
        finalRound =
          drawParticipants.length > 0 &&
          drawParticipants.every((p) => used.includes(p.id));
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          roundComplete: finalRound,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice(
        finalRound
          ? 'Todos os participantes concluíram o Continue Cantando!'
          : 'Pontuação confirmada no ranking!'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar.');
    } finally {
      setBusy(false);
    }
  }

  function finishAndAdvance() {
    if (!game.roundComplete) return;
    askConfirm({
      title: 'Avançar para Dança Congelante?',
      message:
        'Continue Cantando será encerrado preservando todo o histórico e a TV exibirá a apresentação da Dança Congelante.',
      confirmLabel: 'Avançar para Dança Congelante',
      onConfirm: async () => {
        setBusy(true);
        try {
          await setOnAir('dance');
          await setTvDisplay('presentation');
          setNotice('Dança Congelante iniciada!');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function authorizeNewRound() {
    askConfirm({
      title: 'Autorizar nova rodada do Continue Cantando?',
      message: 'Todos voltarão a ficar elegíveis mantendo as pontuações já confirmadas.',
      confirmLabel: 'Autorizar nova rodada',
      onConfirm: async () => {
        setBusy(true);
        try {
          await setDoc(doc(db, 'shows', 'continue-cantando'), {
            ...INITIAL_CONTINUE,
            drawnIds: [],
            roundComplete: false,
            updatedAt: serverTimestamp(),
          });
          setNotice('Nova rodada autorizada.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const remaining = drawParticipants.filter(
    (p) => !(game.drawnIds || []).includes(p.id)
  ).length;
  const previewPoints =
    (game.songs || []).filter((s) => s.result === 'correct').length * 3;

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 02 · Continue Cantando
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Três Músicas (3 pts por acerto)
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
      )}

      {game.status === 'active' && (
        <div className="space-y-2.5">
          {(game.songs || INITIAL_CONTINUE.songs).map((song, idx) => (
            <div
              key={idx}
              className="inset-card rounded-xl p-3.5 flex items-center justify-between gap-3"
            >
              <span className="font-semibold text-sm text-[#f7f2e6]">
                Música {idx + 1} (3 pts)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || game.confirmed}
                  onClick={() => updateSong(idx, 'correct')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    song.result === 'correct'
                      ? 'bg-[#48c78e] text-[#051613]'
                      : 'bg-white/10 text-[#f7f2e6]'
                  }`}
                >
                  Acerto (+3)
                </button>
                <button
                  type="button"
                  disabled={busy || game.confirmed}
                  onClick={() => updateSong(idx, 'wrong')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    song.result === 'wrong'
                      ? 'bg-[#a62c38] text-white'
                      : 'bg-white/10 text-[#f7f2e6]'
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

      {(game.status === 'idle' || game.status === 'completed') && !game.roundComplete && (
        <button
          type="button"
          disabled={busy || remaining === 0}
          onClick={drawParticipant}
          className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
        >
          Sortear próximo participante
        </button>
      )}

      {game.roundComplete && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={finishAndAdvance}
            className="py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
          >
            Encerrar e ir para Dança Congelante
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={authorizeNewRound}
            className="py-3 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
          >
            Autorizar nova rodada
          </button>
        </div>
      )}
    </section>
  );
};

interface DancePanelProps {
  game: DanceState;
  danceNow: number;
  drawParticipants: Participant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
}

export const DancePanel: React.FC<DancePanelProps> = ({
  game,
  danceNow,
  drawParticipants,
  busy,
  setBusy,
  setNotice,
}) => {
  async function drawGroup() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as DanceState) : INITIAL_DANCE;
        if (['selection', 'active'].includes(current.status) && !current.confirmed) {
          throw new Error('Conclua a rodada atual antes de sortear outro grupo.');
        }
        const used = Array.isArray(current.drawnIds) ? current.drawnIds : [];
        const declined = Array.isArray(current.declinedIds) ? current.declinedIds : [];
        const eligible = drawParticipants.filter(
          (p) => !used.includes(p.id) && !declined.includes(p.id)
        );
        if (!eligible.length) {
          throw new Error('Todos os participantes elegíveis já participaram ou recusaram.');
        }
        const picked = shuffleList(eligible).slice(0, 4);
        const contestants = picked.map((p) => ({
          id: p.id,
          name: p.name,
          photoUrl: p.photoUrl || '',
          accepted: false,
          eliminated: false,
        }));
        tx.set(ref, {
          ...INITIAL_DANCE,
          status: 'selection',
          contestants,
          drawnIds: [...new Set([...used, ...picked.map((p) => p.id)])],
          declinedIds: declined,
          round: Number(current.round || 1) + (current.status === 'completed' ? 1 : 0),
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Grupo sorteado! Confirme quem vai participar.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear grupo.');
    } finally {
      setBusy(false);
    }
  }

  async function acceptParticipant(pid: string) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Sorteio não encontrado.');
        const current = snap.data() as DanceState;
        if (current.status !== 'selection' || current.confirmed) {
          throw new Error('A seleção não está aberta.');
        }
        const updated = (current.contestants || []).map((p) =>
          p.id === pid ? { ...p, accepted: true } : p
        );
        tx.update(ref, { contestants: updated, updatedAt: serverTimestamp() });
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar.');
    } finally {
      setBusy(false);
    }
  }

  async function declineParticipant(pid: string) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Sorteio não encontrado.');
        const current = snap.data() as DanceState;
        const contestants = current.contestants || [];
        const remaining = contestants.filter((p) => p.id !== pid);
        const declinedIds = [...new Set([...(current.declinedIds || []), pid])];
        const presentIds = remaining.map((p) => p.id);
        const used = current.drawnIds || [];

        const fresh = drawParticipants.filter(
          (p) =>
            !presentIds.includes(p.id) &&
            !declinedIds.includes(p.id) &&
            !used.includes(p.id)
        );
        const replacement = shuffleList(fresh)[0];
        if (replacement) {
          remaining.push({
            id: replacement.id,
            name: replacement.name,
            photoUrl: replacement.photoUrl || '',
            accepted: false,
            eliminated: false,
          });
        }
        tx.update(ref, {
          contestants: remaining,
          declinedIds,
          drawnIds: [...new Set([...used, ...(replacement ? [replacement.id] : [])])],
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Recusa registrada. Vaga preenchida sem refazer o grupo.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao substituir vaga.');
    } finally {
      setBusy(false);
    }
  }

  async function startDance() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Sorteio não encontrado.');
        const current = snap.data() as DanceState;
        const contestants = current.contestants || [];
        if (
          current.status !== 'selection' ||
          contestants.length < 1 ||
          contestants.some((p) => !p.accepted)
        ) {
          throw new Error('Confirme todos os participantes sorteados antes de iniciar.');
        }
        tx.update(ref, {
          status: 'active',
          endsAt: null,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Dança iniciada! Ative o cronômetro quando soltar a música.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao iniciar dança.');
    } finally {
      setBusy(false);
    }
  }

  async function startTimer() {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data().status !== 'active' || snap.data().endsAt) {
          throw new Error('Cronômetro indisponível nesta etapa.');
        }
        tx.update(ref, { endsAt: Date.now() + 90000, updatedAt: serverTimestamp() });
      });
      setNotice('Cronômetro de 1min30s iniciado!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro no cronômetro.');
    } finally {
      setBusy(false);
    }
  }

  async function eliminateParticipant(pid: string) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Rodada não encontrada.');
        const current = snap.data() as DanceState;
        const updated = (current.contestants || []).map((p) =>
          p.id === pid ? { ...p, eliminated: true } : p
        );
        const remainingCount = updated.filter((p) => !p.eliminated).length;
        if (remainingCount === 0) {
          tx.update(ref, {
            contestants: updated,
            confirmed: true,
            status: 'completed',
            noWinner: true,
            winnerId: null,
            winnerName: '',
            winnerIds: [],
            winnerNames: [],
            isTie: false,
            endsAt: null,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(ref, { contestants: updated, updatedAt: serverTimestamp() });
        }
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao eliminar.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmWinners(isTie: boolean) {
    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'danca-congelante');
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Rodada não encontrada.');
        const current = snap.data() as DanceState;
        const survivors = (current.contestants || []).filter((p) => !p.eliminated);
        if (isTie ? survivors.length < 2 : survivors.length !== 1) {
          throw new Error('Quantidade de sobreviventes incompatível com a ação.');
        }
        survivors.forEach((winner) => {
          tx.set(doc(collection(db, 'scores')), {
            attraction: 'danca-congelante',
            participantId: winner.id,
            participantName: winner.name,
            points: 5,
            confirmed: true,
            round: Number(current.round || 1),
            contestants: current.contestants,
            createdAt: serverTimestamp(),
          });
        });
        tx.update(ref, {
          confirmed: true,
          status: 'completed',
          winnerId: survivors[0].id,
          winnerName: survivors.map((w) => w.name).join(' e '),
          winnerIds: survivors.map((w) => w.id),
          winnerNames: survivors.map((w) => w.name),
          isTie: survivors.length > 1,
          updatedAt: serverTimestamp(),
        });
      });
      setNotice('Vencedor(es) da Dança Congelante confirmados (+5 pts cada)!');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao confirmar vencedor.');
    } finally {
      setBusy(false);
    }
  }

  const remainingSeconds = game.endsAt
    ? Math.max(0, Math.ceil((Number(game.endsAt) - danceNow) / 1000))
    : null;
  const timerStr =
    remainingSeconds === null
      ? 'Aguardando música'
      : `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;
  const survivors = (game.contestants || []).filter((p) => !p.eliminated);

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 03 · Dança Congelante
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Grupo de até 4 Participantes (5 pts)
          </h2>
        </div>
        {game.status === 'active' && (
          <strong className="font-mono-code tabular-nums text-lg text-[#f0d58b]">
            {timerStr}
          </strong>
        )}
      </div>

      {game.status === 'selection' && (
        <div className="space-y-3">
          {(game.contestants || []).map((person) => (
            <div
              key={person.id}
              className="inset-card rounded-xl p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Avatar name={person.name} photoUrl={person.photoUrl} sizeClass="w-10 h-10" />
                <span className="font-semibold text-sm text-[#f7f2e6]">{person.name}</span>
              </div>
              {person.accepted ? (
                <span className="text-xs font-bold text-[#48c78e]">Confirmado</span>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => acceptParticipant(person.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#48c78e] text-[#051613] text-xs font-bold cursor-pointer"
                  >
                    Aceita
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => declineParticipant(person.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#a62c38] text-white text-xs font-bold cursor-pointer"
                  >
                    Recusa
                  </button>
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            disabled={
              busy ||
              !game.contestants.length ||
              game.contestants.some((p) => !p.accepted)
            }
            onClick={startDance}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
          >
            Iniciar Dança Congelante
          </button>
        </div>
      )}

      {game.status === 'active' && (
        <div className="space-y-4">
          {!game.endsAt && (
            <button
              type="button"
              disabled={busy}
              onClick={startTimer}
              className="w-full py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] cursor-pointer"
            >
              Iniciar cronômetro (01:30)
            </button>
          )}
          <div className="space-y-2">
            {(game.contestants || []).map((person) => (
              <div
                key={person.id}
                className="inset-card rounded-xl p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={person.name} photoUrl={person.photoUrl} sizeClass="w-10 h-10" />
                  <span
                    className={`font-semibold text-sm ${
                      person.eliminated ? 'line-through text-[#9fb1aa]' : 'text-[#f7f2e6]'
                    }`}
                  >
                    {person.name}
                  </span>
                </div>
                {person.eliminated ? (
                  <span className="text-xs font-bold text-[#ffb3ba]">Eliminado</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => eliminateParticipant(person.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#a62c38] text-white text-xs font-bold cursor-pointer"
                  >
                    Eliminar (se mexeu)
                  </button>
                )}
              </div>
            ))}
          </div>

          {survivors.length === 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmWinners(false)}
              className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer"
            >
              Confirmar {survivors[0].name} como vencedor (+5 pts)
            </button>
          )}

          {survivors.length >= 2 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmWinners(true)}
              className="w-full py-3 rounded-xl border border-[#d8b45a]/50 bg-[#d8b45a]/15 text-[#f0d58b] font-bold text-sm hover:bg-[#d8b45a]/25 cursor-pointer"
            >
              Confirmar empate ({survivors.length} restantes · +5 pts cada)
            </button>
          )}
        </div>
      )}

      {(game.status === 'idle' || game.status === 'completed') && (
        <div className="space-y-3">
          {game.status === 'completed' && (
            <div className="inset-card rounded-xl p-4 text-center text-sm font-semibold text-[#48c78e]">
              {game.noWinner
                ? 'Rodada encerrada sem vencedor (0 pontos).'
                : `Vencedor(es): ${(game.winnerNames || [game.winnerName]).join(' · ')} (+5 pts cada)`}
            </div>
          )}
          <button
            type="button"
            disabled={busy || !drawParticipants.length}
            onClick={drawGroup}
            className="w-full py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
          >
            Sortear grupo (até 4 participantes)
          </button>
        </div>
      )}
    </section>
  );
};
