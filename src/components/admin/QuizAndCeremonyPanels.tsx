import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Tv,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { groupRankingTiers, isPresenterParticipant } from '../../config/attractions';
import { QUIZ_QUESTIONS } from '../../data/quizQuestions';
import { DEFAULT_GRAND_CHAMPION_SPEECHES, shuffleList } from '../../data/roster';
import type {
  AttractionId,
  CeremonialAttractionState,
  GrandChampionPublicState,
  Participant,
  QuizAnswerKeyEntry,
  QuizClaimRecord,
  QuizState,
  RankedParticipant,
  TvViewMode,
} from '../../types/natalShow';
import type { ConfirmDialogState } from '../common/ConfirmActionModal';

interface QuizPanelProps {
  quizGame: QuizState;
  quizNow: number;
  participants: Participant[];
  quizClaims: QuizClaimRecord[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  setTvDisplay: (view: TvViewMode) => Promise<void>;
}

function getDeadlineMs(deadline: QuizState['deadline']): number {
  if (!deadline) return 0;
  if (typeof deadline === 'number') return deadline;
  if (deadline instanceof Date) return deadline.getTime();
  if (typeof (deadline as { toMillis?: () => number }).toMillis === 'function') {
    return (deadline as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const QuizPanel: React.FC<QuizPanelProps> = ({
  quizGame,
  quizNow,
  participants,
  quizClaims,
  busy,
  setBusy,
  setNotice,
  setTvDisplay,
}) => {
  const deadlineMs = getDeadlineMs(quizGame.deadline);
  const timerExpired = deadlineMs > 0 && deadlineMs <= quizNow;
  const remainingSec =
    quizGame.phase === 'answering' && deadlineMs > 0
      ? Math.max(0, Math.ceil((deadlineMs - quizNow) / 1000))
      : 0;
  const competitiveParticipants = participants.filter(
    (p) => p.active !== false && !isPresenterParticipant(p)
  );
  const portalUrl = `${window.location.origin}${window.location.pathname}?participar=1`;

  async function drawQuizQuestion() {
    if (busy) return;
    const phase = quizGame.phase || 'idle';
    if (phase === 'answering' && !timerExpired) {
      setNotice('Aguarde os dez segundos terminarem antes de sortear a próxima pergunta.');
      return;
    }
    if (!['idle', 'answering', 'revealed'].includes(phase)) {
      setNotice('Não é possível sortear uma pergunta nesta etapa.');
      return;
    }
    if (Number(quizGame.questionNumber || 0) >= QUIZ_QUESTIONS.length) {
      setNotice('As 30 perguntas já foram sorteadas. Clique em Finalizar e Apurar Quiz.');
      return;
    }

    const used = quizGame.usedQuestionIds || [];
    const available = QUIZ_QUESTIONS.filter((q) => !used.includes(q.id));
    if (!available.length) {
      setNotice('Não há mais perguntas disponíveis.');
      return;
    }

    setBusy(true);
    try {
      const selected = available[Math.floor(Math.random() * available.length)];
      const options = shuffleList(selected.options);
      const questionId = `${selected.id}_${Date.now()}`;
      const correctIndex = options.indexOf(selected.answer);
      if (correctIndex < 0) throw new Error('Alternativa correta não encontrada.');

      const questionNumber = Number(quizGame.questionNumber || 0) + 1;
      const previousHistory = quizGame.questionHistory || [];
      const scoringStartNumber = Number(quizGame.scoringStartNumber ?? 0);
      const questionHistory = [
        ...previousHistory,
        { questionId, questionNumber, question: selected.question, options },
      ];

      await setDoc(doc(db, 'private', `quiz-answer-${questionId}`), {
        questionId,
        questionNumber,
        question: selected.question,
        options,
        correctAnswer: selected.answer,
        correctIndex,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'private', 'quiz-current'), {
        questionId,
        correctAnswer: selected.answer,
        correctIndex,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'shows', 'quiz'), {
        phase: 'waiting',
        questionId,
        questionNumber,
        scoringStartNumber,
        question: selected.question,
        options,
        deadline: null,
        usedQuestionIds: [...used, selected.id],
        questionHistory,
        results: [],
        answerKey: [],
        confirmed: false,
        updatedAt: serverTimestamp(),
      });
      await setTvDisplay('proof');
      setNotice(
        `Pergunta ${questionNumber} de ${QUIZ_QUESTIONS.length} sorteada. Ative o cronômetro quando todos estiverem prontos.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao sortear pergunta.');
    } finally {
      setBusy(false);
    }
  }

  async function activateQuizTimer() {
    if (busy || quizGame.phase !== 'waiting') return;
    setBusy(true);
    try {
      await setDoc(
        doc(db, 'shows', 'quiz'),
        {
          phase: 'answering',
          deadline: Timestamp.fromMillis(Date.now() + 10000),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setNotice('Cronômetro ativado! 10 segundos para responder.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao ativar cronômetro.');
    } finally {
      setBusy(false);
    }
  }

  async function finishQuiz() {
    if (
      busy ||
      quizGame.phase !== 'answering' ||
      Number(quizGame.questionNumber) < QUIZ_QUESTIONS.length ||
      !timerExpired
    ) {
      setNotice('Aguarde o encerramento do tempo da 30ª pergunta.');
      return;
    }

    setBusy(true);
    try {
      const history = quizGame.questionHistory || [];
      const scoringStartNumber = Number(quizGame.scoringStartNumber ?? 0);
      const expectedQuestionCount = QUIZ_QUESTIONS.length - scoringStartNumber;
      if (history.length !== expectedQuestionCount) {
        throw new Error(
          `Histórico incompleto: ${history.length} de ${expectedQuestionCount} perguntas válidas.`
        );
      }

      const answerKey: QuizAnswerKeyEntry[] = [];
      for (const item of history) {
        const secretSnap = await getDoc(
          doc(db, 'private', `quiz-answer-${item.questionId}`)
        );
        if (!secretSnap.exists()) {
          throw new Error(`Gabarito privado ausente na pergunta ${item.questionNumber}.`);
        }
        const secret = secretSnap.data();
        if (secret.questionId !== item.questionId) {
          throw new Error(`Gabarito não corresponde à pergunta ${item.questionNumber}.`);
        }
        answerKey.push({
          questionNumber: item.questionNumber,
          question: item.question,
          options: item.options,
          correctAnswer: String(secret.correctAnswer),
          correctIndex: Number(secret.correctIndex),
        });
      }

      const responseSnap = await getDocs(collection(db, 'quizResponses'));
      const responses = new Map<string, Map<string, number>>();
      responseSnap.docs.forEach((item) => {
        const data = item.data();
        if (!responses.has(data.questionId)) {
          responses.set(data.questionId, new Map());
        }
        responses
          .get(data.questionId)!
          .set(String(data.participantId), Number(data.answerIndex));
      });

      const results = competitiveParticipants
        .map((person) => {
          let correctAnswers = 0;
          let answeredQuestions = 0;
          for (const item of history) {
            const answerIndex = responses.get(item.questionId)?.get(person.id);
            if (answerIndex !== undefined) {
              answeredQuestions += 1;
              const key = answerKey.find(
                (entry) => entry.questionNumber === item.questionNumber
              );
              if (key && answerIndex === key.correctIndex) correctAnswers += 1;
            }
          }
          return {
            participantId: person.id,
            participantName: person.name,
            correctAnswers,
            answeredQuestions,
            points: correctAnswers * 5,
          };
        })
        .sort((a, b) => b.points - a.points);

      const oldScores = await getDocs(collection(db, 'scores'));
      const batch = writeBatch(db);
      for (const result of results) {
        const previousQuizScores = oldScores.docs.filter(
          (item) =>
            item.data().attraction === 'quiz' &&
            item.data().confirmed === true &&
            item.data().participantId === result.participantId
        );
        const alreadyRegistered = previousQuizScores.reduce(
          (sum, item) => sum + Number(item.data().points || 0),
          0
        );
        if (alreadyRegistered > result.points) {
          throw new Error(
            `Já existem ${alreadyRegistered} pontos confirmados de Quiz para ${result.participantName}.`
          );
        }
        const diff = result.points - alreadyRegistered;
        if (diff > 0) {
          batch.set(doc(collection(db, 'scores')), {
            attraction: 'quiz',
            participantId: result.participantId,
            participantName: result.participantName,
            correctAnswers: result.correctAnswers,
            answeredQuestions: result.answeredQuestions,
            points: diff,
            confirmed: true,
            createdAt: serverTimestamp(),
          });
        }
      }

      batch.set(
        doc(db, 'shows', 'quiz'),
        {
          phase: 'finished',
          results,
          answerKey,
          confirmed: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      setNotice('Quiz finalizado! Gabarito e pontuações exibidos na TV e enviados ao ranking.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao finalizar Quiz.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 04 · Quiz de Conhecimentos
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Quiz Interativo no Celular
          </h2>
        </div>
        <span className="text-xs font-mono-code tabular-nums text-[#f0d58b] font-bold">
          {quizGame.questionNumber || 0}/{QUIZ_QUESTIONS.length}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center inset-card rounded-xl p-4">
        <div className="md:col-span-4 flex flex-col items-center gap-2">
          <div className="bg-white p-2.5 rounded-xl">
            <QRCodeSVG value={portalUrl} size={112} />
          </div>
          <span className="text-[11px] text-[#b6c4be] text-center">
            Portal Geral · exige PIN pessoal
          </span>
        </div>
        <div className="md:col-span-8 space-y-2 text-sm text-[#c8d4ce]">
          <p>
            Cada pergunta vale <strong className="text-[#f0d58b]">5 pontos</strong> com janela de{' '}
            <strong className="text-[#f0d58b]">10 segundos</strong>. O gabarito permanece protegido até o fim das 30 perguntas.
          </p>
          <p className="text-xs text-[#b6c4be]">
            Dispositivos autenticados e vinculados:{' '}
            <strong className="text-[#48c78e] font-mono-code tabular-nums">
              {quizClaims.length}/{competitiveParticipants.length}
            </strong>{' '}
            (confira os PINs individuais na aba Participantes).
          </p>
        </div>
      </div>

      {quizGame.question && quizGame.phase !== 'finished' && (
        <div className="inset-card rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
              Pergunta {quizGame.questionNumber} de {QUIZ_QUESTIONS.length}
            </p>
            {quizGame.phase === 'answering' && (
              <span className="font-mono-code tabular-nums text-lg font-bold text-[#f0d58b]">
                {remainingSec > 0 ? `${remainingSec}s` : 'Tempo encerrado'}
              </span>
            )}
          </div>
          <h3 className="font-display text-xl text-[#f7f2e6]">{quizGame.question}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#c8d4ce]">
            {(quizGame.options || []).map((opt, idx) => (
              <div key={idx} className="px-3 py-2 rounded-lg bg-[#051613] border border-white/10">
                <strong className="text-[#d8b45a] mr-1.5">
                  {String.fromCharCode(65 + idx)}.
                </strong>
                {opt}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        {(quizGame.phase === 'idle' ||
          ((quizGame.phase === 'answering' || quizGame.phase === 'revealed') &&
            Number(quizGame.questionNumber || 0) < QUIZ_QUESTIONS.length)) && (
          <button
            type="button"
            disabled={busy || (quizGame.phase === 'answering' && !timerExpired)}
            onClick={drawQuizQuestion}
            className="flex-1 py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
          >
            {quizGame.questionNumber === 0
              ? 'Sortear Pergunta 1 de 30'
              : `Sortear Pergunta ${Number(quizGame.questionNumber) + 1} de 30`}
          </button>
        )}

        {quizGame.phase === 'waiting' && (
          <button
            type="button"
            disabled={busy}
            onClick={activateQuizTimer}
            className="flex-1 py-3 rounded-xl bg-[#48c78e] text-[#051613] font-bold text-sm hover:bg-[#62d6a1] transition-colors cursor-pointer disabled:opacity-50"
          >
            Ativar cronômetro (10s)
          </button>
        )}

        {quizGame.phase === 'answering' &&
          Number(quizGame.questionNumber) >= QUIZ_QUESTIONS.length && (
            <button
              type="button"
              disabled={busy || !timerExpired}
              onClick={finishQuiz}
              className="flex-1 py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
            >
              Finalizar Quiz e revelar gabarito
            </button>
          )}
      </div>

      {quizGame.phase === 'finished' && (
        <div className="inset-card rounded-xl p-4 space-y-3">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#48c78e] font-bold">
            Quiz Finalizado · Apuração Confirmada
          </p>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {(quizGame.results || []).map((item, idx) => (
              <div
                key={item.participantId}
                className="flex justify-between text-sm py-1.5 border-t border-white/10"
              >
                <span className="text-[#f7f2e6]">
                  {idx + 1}. {item.participantName} ({item.correctAnswers} acertos)
                </span>
                <strong className="font-mono-code tabular-nums text-[#f0d58b]">
                  {item.points} pts
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

interface CeremonialPanelProps {
  id: Extract<AttractionId, 'amigo-secreto' | 'momento-coracao'>;
  orderLabel: string;
  title: string;
  description: string;
  state: CeremonialAttractionState;
  docId: string;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  setOnAir: (id: AttractionId) => Promise<void>;
  setTvDisplay: (view: TvViewMode) => Promise<void>;
}

export const CeremonialAttractionPanel: React.FC<CeremonialPanelProps> = ({
  id,
  orderLabel,
  title,
  description,
  state,
  docId,
  busy,
  setBusy,
  setNotice,
  setOnAir,
  setTvDisplay,
}) => {
  async function showOnTv(view: TvViewMode, status: CeremonialAttractionState['status']) {
    setBusy(true);
    try {
      await setOnAir(id);
      await setTvDisplay(view);
      await setDoc(
        doc(db, 'shows', docId),
        {
          status,
          confirmed: status === 'completed',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setNotice(
        status === 'completed'
          ? `${title} marcado como concluído. Nenhuma pontuação foi alterada.`
          : `${title} exibido na TV.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao atualizar tela da atração.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração {orderLabel} · Quadro Especial
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">{title}</h2>
        </div>
        <span
          className={`text-xs font-semibold ${
            state.confirmed ? 'text-[#48c78e]' : 'text-[#f0d58b]'
          }`}
        >
          {state.confirmed
            ? 'Concluída'
            : state.status === 'active'
              ? 'No palco'
              : 'Pronta para exibição'}
        </span>
      </div>

      <p className="text-sm text-[#b6c4be] leading-relaxed">{description}</p>

      <div className="inset-card rounded-xl p-4 text-xs text-[#c8d4ce]">
        Este quadro é exclusivamente de confraternização e exibição na TV. Não realiza sorteio automático no sistema, não distribui pontos e não altera o ranking geral.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => showOnTv('presentation', 'active')}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4 text-[#d8b45a]" />
          <span>Apresentar na TV</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => showOnTv('proof', 'active')}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
        >
          <Tv className="w-4 h-4" />
          <span>Exibir painel no palco</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => showOnTv('proof', 'completed')}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#48c78e]/20 border border-[#48c78e]/45 text-[#9bf0c9] font-bold text-sm hover:bg-[#48c78e]/30 cursor-pointer disabled:opacity-50"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{state.confirmed ? 'Concluído' : 'Marcar como concluído'}</span>
        </button>
      </div>
    </section>
  );
};

interface GrandeCampeaoPanelProps {
  grandChampionPublic: GrandChampionPublicState;
  ranking: RankedParticipant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  setOnAir: (id: AttractionId) => Promise<void>;
  setTvDisplay: (view: TvViewMode) => Promise<void>;
  askConfirm: (dialog: Omit<ConfirmDialogState, 'open'>) => void;
}

const SPEECH_LABELS = [
  '1 · Abertura',
  '2 · Terceiro Lugar',
  '3 · Segundo Lugar',
  '4 · Grande Campeão',
];

export const GrandeCampeaoPanel: React.FC<GrandeCampeaoPanelProps> = ({
  grandChampionPublic,
  ranking,
  busy,
  setBusy,
  setNotice,
  setOnAir,
  setTvDisplay,
}) => {
  const [drafts, setDrafts] = useState<string[]>(DEFAULT_GRAND_CHAMPION_SPEECHES);
  const [speechIndex, setSpeechIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [speechDone, setSpeechDone] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 3>(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!reading) return;
    const el = scrollRef.current;
    if (!el) return;
    const timer = window.setInterval(() => {
      el.scrollTop += speed;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 3) {
        window.clearInterval(timer);
        setReading(false);
        setSpeechDone(true);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [reading, speed, speechIndex]);

  const tiers = groupRankingTiers(ranking);
  const thirdTier = tiers[2];
  const secondTier = tiers[1];
  const firstTier = tiers[0];

  async function revealPlacement(
    phase: GrandChampionPublicState['phase'],
    placement: string | null,
    winners: RankedParticipant[]
  ) {
    setBusy(true);
    try {
      await setOnAir('grande-campeao');
      await setTvDisplay('proof');
      await setDoc(doc(db, 'shows', 'grande-campeao-public'), {
        phase,
        placement,
        winners: winners.map((w) => ({
          participantId: w.id,
          participantName: w.name,
          photoUrl: w.photoUrl || '',
          points: w.points,
        })),
        updatedAt: serverTimestamp(),
      });
      setNotice(
        placement
          ? `${placement} revelado na Smart TV!`
          : phase === 'finished'
            ? 'Cerimônia do Grande Campeão finalizada!'
            : 'Suspense iniciado na Smart TV!'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro na revelação.');
    } finally {
      setBusy(false);
    }
  }

  function switchSpeech(idx: number) {
    setSpeechIndex(idx);
    setReading(false);
    setSpeechDone(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }

  return (
    <section className="surface-card rounded-2xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
            Atração 13 · Grande Campeão
          </p>
          <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Teleprompter e Cerimônia de Pódio
          </h2>
        </div>
        <span className="text-xs font-semibold text-[#f0d58b] capitalize">
          Fase: {grandChampionPublic.phase}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {SPEECH_LABELS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => switchSpeech(idx)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              speechIndex === idx
                ? 'bg-[#d8b45a] text-[#051613] border-[#f0d58b]'
                : 'bg-[#071915] text-[#f7f2e6] border-white/15 hover:border-[#d8b45a]/50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#b6c4be]">
            Texto editável ({SPEECH_LABELS[speechIndex]})
          </label>
          <textarea
            value={drafts[speechIndex]}
            onChange={(e) => {
              const next = [...drafts];
              next[speechIndex] = e.target.value;
              setDrafts(next);
            }}
            rows={6}
            className="w-full rounded-xl bg-[#071915] border border-white/15 p-3.5 text-sm text-[#f7f2e6] leading-relaxed focus:outline-none focus:border-[#d8b45a]"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#b6c4be]">
              Leitura em tela (Teleprompter)
            </span>
            <div className="flex items-center gap-1">
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono-code font-bold cursor-pointer ${
                    speed === s
                      ? 'bg-[#d8b45a] text-[#051613]'
                      : 'bg-white/10 text-[#f7f2e6]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
          <div
            ref={scrollRef}
            className="h-36 overflow-y-auto rounded-xl bg-[#051613] border border-[#d8b45a]/35 p-4 text-lg leading-relaxed font-display text-[#f7f2e6]"
          >
            <div className="pb-16">{drafts[speechIndex]}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSpeechDone(false);
                setReading((prev) => !prev);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-xs cursor-pointer"
            >
              {reading ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{reading ? 'Pausar' : speechDone ? 'Reler' : 'Iniciar'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReading(false);
                setSpeechDone(false);
                if (scrollRef.current) scrollRef.current.scrollTop = 0;
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-[#f7f2e6] font-semibold text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
            {speechIndex < 3 && (
              <button
                type="button"
                onClick={() => switchSpeech(speechIndex + 1)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-[#f7f2e6] font-semibold text-xs cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Próximo texto</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/10 space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d8b45a]">
          Revelação Oficial na Smart TV (empates permanecem juntos)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => revealPlacement('suspense', null, [])}
            className="py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-[#f7f2e6] hover:bg-white/10 cursor-pointer disabled:opacity-50"
          >
            Tela de suspense na TV
          </button>
          <button
            type="button"
            disabled={busy || !thirdTier}
            onClick={() =>
              revealPlacement('revealed', '3º LUGAR', thirdTier?.members || [])
            }
            className="py-2.5 px-3 rounded-xl border border-[#d8b45a]/45 bg-[#d8b45a]/15 text-xs font-bold text-[#f0d58b] hover:bg-[#d8b45a]/25 cursor-pointer disabled:opacity-45"
          >
            Revelar 3º Lugar ({thirdTier?.members.length || 0})
          </button>
          <button
            type="button"
            disabled={busy || !secondTier}
            onClick={() =>
              revealPlacement('revealed', '2º LUGAR', secondTier?.members || [])
            }
            className="py-2.5 px-3 rounded-xl border border-[#d8b45a]/45 bg-[#d8b45a]/15 text-xs font-bold text-[#f0d58b] hover:bg-[#d8b45a]/25 cursor-pointer disabled:opacity-45"
          >
            Revelar 2º Lugar ({secondTier?.members.length || 0})
          </button>
          <button
            type="button"
            disabled={busy || !firstTier}
            onClick={() =>
              revealPlacement('finished', 'GRANDE CAMPEÃO', firstTier?.members || [])
            }
            className="py-2.5 px-3 rounded-xl bg-[#d8b45a] text-[#051613] text-xs font-bold hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
          >
            Revelar 1º Lugar ({firstTier?.members.length || 0})
          </button>
        </div>
      </div>
    </section>
  );
};
