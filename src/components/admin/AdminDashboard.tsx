import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  LogOut,
  MonitorOff,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Tv,
  Users,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../../firebase';
import {
  ATTRACTIONS,
  computeGlobalRanking,
  evaluateAttractionCompletion,
  getAttractionMeta,
  getNextAttraction,
  getScoreAttractionLabel,
  isPresenterParticipant,
} from '../../config/attractions';
import {
  INITIAL_ARTIST,
  INITIAL_BOMB,
  INITIAL_CEREMONIAL,
  INITIAL_CONTINUE,
  INITIAL_DANCE,
  INITIAL_GRAND_CHAMPION_PUBLIC,
  INITIAL_KARAOKE,
  INITIAL_MYSTERY,
  INITIAL_PONTINHOS,
  INITIAL_POOL,
  INITIAL_QUIZ,
  INITIAL_WHO_KNOWS,
} from '../../data/initialStates';
import type {
  AllShowStates,
  ArtistBankItem,
  AttractionId,
  Participant,
  QuizClaimRecord,
  QuizPinRecord,
  QuizUserLockRecord,
  ScoreRecord,
  TvViewMode,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';
import {
  ConfirmActionModal,
  type ConfirmDialogState,
} from '../common/ConfirmActionModal';
import { BombRelogioAdmin } from './BombRelogioAdmin';
import { ContinuePanel, DancePanel, KaraokePanel } from './MusicAndPartyPanels';
import { ParticipantManager } from './ParticipantManager';
import {
  CeremonialAttractionPanel,
  GrandeCampeaoPanel,
  QuizPanel,
} from './QuizAndCeremonyPanels';
import { WhoKnowsAdmin } from './WhoKnowsAdmin';
import {
  ArtistPanel,
  MysteryPanel,
  PontinhosPanel,
  PoolPanel,
} from './WordPuzzleAndSkillPanels';

interface AdminDashboardProps {
  userEmail: string;
  participants: Participant[];
  scores: ScoreRecord[];
  showStates: AllShowStates;
  danceNow: number;
  bombNow: number;
  quizNow: number;
  artistSecret: { artistName?: string; category?: string };
  artistBank: ArtistBankItem[];
  quizPins: QuizPinRecord[];
  quizClaims: QuizClaimRecord[];
  quizUserLocks: QuizUserLockRecord[];
}

type AdminSection = 'command' | 'participants' | 'ranking' | 'system';

const TV_MODES: Array<{ id: TvViewMode; label: string }> = [
  { id: 'presentation', label: 'Apresentação' },
  { id: 'proof', label: 'Prova' },
  { id: 'rules', label: 'Regras' },
  { id: 'participants', label: 'Participantes' },
  { id: 'scores', label: 'Pontuação' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'off', label: 'Espera' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userEmail,
  participants,
  scores,
  showStates,
  danceNow,
  bombNow,
  quizNow,
  artistSecret,
  artistBank,
  quizPins,
  quizClaims,
  quizUserLocks,
}) => {
  const [section, setSection] = useState<AdminSection>('command');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<ConfirmDialogState | null>(null);

  const liveAttraction = showStates.liveControl.attraction;
  const tvView = showStates.liveControl.view;

  const drawParticipants = useMemo(
    () => participants.filter((p) => !isPresenterParticipant(p)),
    [participants]
  );

  const ranking = useMemo(
    () => computeGlobalRanking(participants, scores),
    [participants, scores]
  );

  const confirmedScores = useMemo(
    () => scores.filter((s) => s.confirmed === true),
    [scores]
  );

  const currentMeta = getAttractionMeta(liveAttraction);
  const currentCompletion = evaluateAttractionCompletion(
    liveAttraction,
    showStates,
    drawParticipants
  );

  function askConfirm(nextDialog: Omit<ConfirmDialogState, 'open'>) {
    setDialog({ ...nextDialog, open: true });
  }

  async function setOnAir(attraction: AttractionId) {
    await setDoc(
      doc(db, 'shows', 'live-control'),
      { attraction, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  async function setTvDisplay(view: TvViewMode) {
    await setDoc(
      doc(db, 'shows', 'live-control'),
      { view, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  async function selectAttraction(targetId: AttractionId) {
    if (targetId === liveAttraction) return;
    const performSwitch = async () => {
      setBusy(true);
      try {
        await setOnAir(targetId);
        await setTvDisplay('presentation');
        const targetMeta = getAttractionMeta(targetId);
        setNotice(
          `Atração ${targetMeta?.orderLabel} · ${targetMeta?.name} selecionada na TV.`
        );
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Erro ao trocar atração.');
      } finally {
        setBusy(false);
      }
    };

    if (currentCompletion.inProgress) {
      askConfirm({
        title: `Sair de ${currentMeta?.name || 'atração atual'}?`,
        message: `${currentCompletion.reason} Os pontos já confirmados serão mantidos. Deseja encerrar a exibição atual e mudar para ${getAttractionMeta(targetId)?.name}?`,
        confirmLabel: 'Confirmar troca de atração',
        danger: true,
        onConfirm: performSwitch,
      });
      return;
    }

    await performSwitch();
  }

  async function goToNextAttraction() {
    const next = getNextAttraction(liveAttraction);
    if (!next) {
      setNotice('Esta já é a última atração da programação oficial (13 · Grande Campeão).');
      return;
    }

    const advance = async () => {
      setBusy(true);
      try {
        await setOnAir(next.id);
        await setTvDisplay('presentation');
        setNotice(`Avançou para ${next.orderLabel} · ${next.name}. Todos os pontos anteriores foram preservados.`);
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Erro ao avançar atração.');
      } finally {
        setBusy(false);
      }
    };

    if (!currentCompletion.completed) {
      askConfirm({
        title: `Encerrar ${currentMeta?.name || 'atração'} antecipadamente?`,
        message: `${currentCompletion.reason} Deseja mesmo encerrar esta atração antecipadamente e avançar para ${next.orderLabel} · ${next.name}? Todas as pontuações já confirmadas serão preservadas.`,
        confirmLabel: `Encerrar e avançar para ${next.name}`,
        danger: true,
        onConfirm: advance,
      });
      return;
    }

    await advance();
  }

  async function endCurrentAttraction() {
    const moveOff = async () => {
      setBusy(true);
      try {
        await setTvDisplay('off');
        setNotice('TV colocada em tela de espera. Todos os dados e pontuações foram preservados.');
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Erro ao colocar TV em espera.');
      } finally {
        setBusy(false);
      }
    };

    if (!currentCompletion.completed) {
      askConfirm({
        title: `Colocar ${currentMeta?.name || 'atração'} em espera?`,
        message: `${currentCompletion.reason} Confirma encerrar a exibição na TV colocando a tela de espera? Todas as pontuações confirmadas serão preservadas.`,
        confirmLabel: 'Confirmar tela de espera',
        danger: true,
        onConfirm: moveOff,
      });
      return;
    }

    await moveOff();
  }

  async function deleteCollectionDocs(collectionName: string): Promise<number> {
    const snap = await getDocs(collection(db, collectionName));
    let batch = writeBatch(db);
    let count = 0;
    for (const item of snap.docs) {
      batch.delete(item.ref);
      count += 1;
      if (count >= 450) {
        await batch.commit();
        batch = writeBatch(db);
        count = 0;
      }
    }
    if (count > 0) await batch.commit();
    return snap.size;
  }

  function handleCleanTestData() {
    askConfirm({
      title: 'Limpar registros de Participante Teste?',
      message:
        'Remove cadastros e pontuações com o nome exato "Participante Teste" ou "Teste". Nenhum participante real será alterado.',
      confirmLabel: 'Limpar dados de teste',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          const [peopleSnap, scoresSnap, karaokeSnap] = await Promise.all([
            getDocs(collection(db, 'participants')),
            getDocs(collection(db, 'scores')),
            getDoc(doc(db, 'shows', 'karaoke')),
          ]);
          const isTest = (v: unknown) =>
            ['participante teste', 'teste'].includes(
              String(v || '').trim().toLocaleLowerCase('pt-BR')
            );
          const testPeople = peopleSnap.docs.filter((d) => isTest(d.data()?.name));
          const testIds = new Set(testPeople.map((d) => d.id));
          const testScores = scoresSnap.docs.filter((d) => {
            const s = d.data();
            return isTest(s.participantName) || testIds.has(s.participantId);
          });
          const karaokeData = karaokeSnap.exists() ? karaokeSnap.data() : INITIAL_KARAOKE;
          const onStage =
            isTest(karaokeData.currentParticipantName) ||
            testIds.has(karaokeData.currentParticipantId);

          if (!testPeople.length && !testScores.length && !onStage) {
            setNotice('Não há registros de teste no banco de dados.');
            return;
          }

          const batch = writeBatch(db);
          testPeople.forEach((d) => batch.delete(d.ref));
          testScores.forEach((d) => batch.delete(d.ref));
          if (onStage) {
            batch.set(doc(db, 'shows', 'karaoke'), {
              ...INITIAL_KARAOKE,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          setNotice('Dados de teste removidos com segurança.');
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao limpar dados de teste.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleCreateSimulation() {
    if (participants.length !== 14) {
      setNotice('A simulação exige exatamente os 14 cadastros oficiais (13 competidores + apresentador).');
      return;
    }
    askConfirm({
      title: 'Criar simulação de Grande Campeão?',
      message:
        'Cria pontuações fictícias marcadas para os 13 competidores (com empate no 2º lugar) preservando pontuações reais. Poderá ser removida com 1 clique depois.',
      confirmLabel: 'Criar simulação',
      onConfirm: async () => {
        setBusy(true);
        try {
          const scoreSnap = await getDocs(collection(db, 'scores'));
          const tag = 'grand-champion-simulation-20261209';
          if (scoreSnap.docs.some((d) => d.data()?.simulationBatch === tag)) {
            throw new Error('Já existe uma simulação ativa. Remova-a antes de criar outra.');
          }
          const totals: Record<string, number> = {};
          scoreSnap.docs.forEach((d) => {
            const data = d.data();
            if (data.confirmed === true) {
              totals[data.participantId] =
                (totals[data.participantId] || 0) + Number(data.points || 0);
            }
          });
          const highestExisting = Math.max(0, ...Object.values(totals));
          const targets = [1400, 1300, 1300, 1200, 1100, 1000, 900, 800, 700, 600, 500, 400, 300];
          const sorted = [...drawParticipants].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt-BR')
          );
          const batch = writeBatch(db);
          sorted.forEach((person, idx) => {
            const cur = totals[person.id] || 0;
            const target = targets[idx] ?? 200;
            batch.set(doc(collection(db, 'scores')), {
              attraction: 'grand-champion-simulation',
              participantId: person.id,
              participantName: person.name,
              points: highestExisting + target - cur,
              confirmed: true,
              simulation: true,
              simulationBatch: tag,
              createdAt: serverTimestamp(),
            });
          });
          await batch.commit();
          await setOnAir('grande-campeao');
          await setTvDisplay('presentation');
          setNotice('Simulação criada com empate preparado no 2º lugar.');
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro na simulação.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleRemoveSimulation() {
    askConfirm({
      title: 'Remover simulação do Grande Campeão?',
      message:
        'Remove exclusivamente as pontuações fictícias da simulação, mantendo todas as pontuações reais intactas.',
      confirmLabel: 'Remover simulação',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          const tag = 'grand-champion-simulation-20261209';
          const snap = await getDocs(collection(db, 'scores'));
          const docs = snap.docs.filter((d) => d.data()?.simulationBatch === tag);
          if (!docs.length) {
            setNotice('Nenhuma pontuação de simulação encontrada.');
            return;
          }
          const batch = writeBatch(db);
          docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
          setNotice(`${docs.length} registro(s) fictício(s) removido(s).`);
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao remover simulação.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleClearScores() {
    askConfirm({
      title: 'Zerar todo o ranking?',
      message:
        'Todos os lançamentos de pontuação serão apagados. Os participantes e seus PINs de acesso ao Quiz serão preservados.',
      confirmLabel: 'Zerar pontuações',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          const total = await deleteCollectionDocs('scores');
          setNotice(`Ranking zerado (${total} registro(s) removido(s)).`);
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao zerar ranking.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleResetPreservingParticipants() {
    askConfirm({
      title: 'Reiniciar evento preservando participantes?',
      message:
        'Apaga todas as pontuações e respostas do Quiz, reinicia as 13 atrações e volta a TV para a apresentação do Karaokê Show (01). Os participantes e PINs serão mantidos.',
      confirmLabel: 'Reiniciar atrações e ranking',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          await deleteCollectionDocs('scores');
          await deleteCollectionDocs('quizResponses');
          const now = serverTimestamp();
          const resetStates: Array<[string, object]> = [
            ['karaoke', INITIAL_KARAOKE],
            ['continue-cantando', INITIAL_CONTINUE],
            ['caixa-misteriosa', INITIAL_MYSTERY],
            ['danca-congelante', INITIAL_DANCE],
            ['bomba-relogio-natal', INITIAL_BOMB],
            ['quem-conhece-quem', INITIAL_WHO_KNOWS],
            ['sinuca', INITIAL_POOL],
            ['jogo-dos-pontinhos', INITIAL_PONTINHOS],
            ['artista-misterioso', INITIAL_ARTIST],
            ['quiz', INITIAL_QUIZ],
            ['amigo-secreto', INITIAL_CEREMONIAL],
            ['momento-coracao', INITIAL_CEREMONIAL],
            ['grande-campeao-public', INITIAL_GRAND_CHAMPION_PUBLIC],
            ['live-control', { attraction: 'karaoke', view: 'presentation' }],
          ];
          await Promise.all(
            resetStates.map(([id, data]) =>
              setDoc(doc(db, 'shows', id), { ...data, updatedAt: now })
            )
          );
          await setDoc(doc(db, 'private', 'artist-misterioso'), {
            artistName: '',
            artistId: '',
            updatedAt: now,
          });
          await setDoc(doc(db, 'private', 'quiz-current'), {
            questionId: '',
            correctAnswer: '',
            correctIndex: -1,
            updatedAt: now,
          });
          setNotice('Evento reiniciado! Participantes e PINs preservados.');
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao reiniciar evento.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleFullReset() {
    askConfirm({
      title: 'Reset total do banco de dados?',
      message:
        'Apaga TODOS os participantes, PINs, vínculos do Quiz, respostas e pontuações, colocando a TV em espera. Apenas administradores serão preservados.',
      confirmLabel: 'Apagar tudo e resetar',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          await deleteCollectionDocs('participants');
          await deleteCollectionDocs('scores');
          await deleteCollectionDocs('quizPins');
          await deleteCollectionDocs('quizClaims');
          await deleteCollectionDocs('quizUserLocks');
          await deleteCollectionDocs('quizResponses');
          const now = serverTimestamp();
          const resetStates: Array<[string, object]> = [
            ['karaoke', INITIAL_KARAOKE],
            ['continue-cantando', INITIAL_CONTINUE],
            ['caixa-misteriosa', INITIAL_MYSTERY],
            ['danca-congelante', INITIAL_DANCE],
            ['bomba-relogio-natal', INITIAL_BOMB],
            ['quem-conhece-quem', INITIAL_WHO_KNOWS],
            ['sinuca', INITIAL_POOL],
            ['jogo-dos-pontinhos', INITIAL_PONTINHOS],
            ['artista-misterioso', INITIAL_ARTIST],
            ['quiz', INITIAL_QUIZ],
            ['amigo-secreto', INITIAL_CEREMONIAL],
            ['momento-coracao', INITIAL_CEREMONIAL],
            ['grande-campeao-public', INITIAL_GRAND_CHAMPION_PUBLIC],
            ['live-control', { attraction: 'none', view: 'off' }],
          ];
          await Promise.all(
            resetStates.map(([id, data]) =>
              setDoc(doc(db, 'shows', id), { ...data, updatedAt: now })
            )
          );
          setNotice('Reset completo concluído.');
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro no reset total.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const tvUrl = `${window.location.origin}${window.location.pathname}?tv=1`;
  const nextAttractionMeta = getNextAttraction(liveAttraction);

  return (
    <div className="min-h-screen stage-backdrop flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#d8b45a]/25 bg-[#051613]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#f7f2e6] truncate">
              NATAL SHOW <span className="text-[#d8b45a]">2026</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-1" aria-label="Navegação do Painel">
            {(
              [
                ['command', 'Comando ao Vivo'],
                ['participants', 'Participantes & Quiz'],
                ['ranking', 'Ranking Geral'],
                ['system', 'Sistema'],
              ] as Array<[AdminSection, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  section === id
                    ? 'bg-[#d8b45a] text-[#051613]'
                    : 'text-[#c8d4ce] hover:text-[#f7f2e6] hover:bg-white/5'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={tvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d8b45a]/45 bg-[#d8b45a]/10 text-xs font-bold text-[#f0d58b] hover:bg-[#d8b45a]/20"
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Abrir TV</span>
            </a>
            <button
              type="button"
              onClick={() => signOut(auth)}
              title={`Sair (${userEmail})`}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#c8d4ce] hover:text-[#f7f2e6] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile section tabs */}
        <div className="md:hidden border-t border-white/10 px-3 py-2 flex gap-1 overflow-x-auto">
          {(
            [
              ['command', 'Comando'],
              ['participants', 'Participantes'],
              ['ranking', 'Ranking'],
              ['system', 'Sistema'],
            ] as Array<[AdminSection, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                section === id
                  ? 'bg-[#d8b45a] text-[#051613]'
                  : 'text-[#c8d4ce] bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
        {notice && (
          <div className="rounded-xl border border-[#d8b45a]/40 bg-[#0d2e27] px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#f7f2e6]">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-xs font-bold text-[#d8b45a] hover:underline cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {section === 'command' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left column: Canonical 13-attraction program & TV remote */}
            <aside className="lg:col-span-4 space-y-5">
              <section className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                      No Ar Agora
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#f7f2e6]">
                      {currentMeta
                        ? `${currentMeta.orderLabel} · ${currentMeta.name}`
                        : 'Transmissão em pausa'}
                    </h2>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      currentCompletion.completed
                        ? 'text-[#48c78e]'
                        : currentCompletion.inProgress
                          ? 'text-[#f0d58b]'
                          : 'text-[#b6c4be]'
                    }`}
                  >
                    {currentCompletion.statusLabel}
                  </span>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#b6c4be] font-semibold mb-2">
                    Modo da Smart TV ({tvView})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
                    {TV_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setTvDisplay(m.id)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          tvView === m.id
                            ? 'bg-[#d8b45a] text-[#051613] border-[#f0d58b]'
                            : 'bg-[#071915] text-[#f7f2e6] border-white/10 hover:border-[#d8b45a]/40'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <button
                    type="button"
                    disabled={busy || !nextAttractionMeta}
                    onClick={goToNextAttraction}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-xs hover:bg-[#f0d58b] cursor-pointer disabled:opacity-45"
                  >
                    <span>
                      {nextAttractionMeta
                        ? `Avançar para ${nextAttractionMeta.orderLabel} · ${nextAttractionMeta.name}`
                        : 'Última atração alcançada'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={endCurrentAttraction}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
                  >
                    <MonitorOff className="w-3.5 h-3.5 text-[#d8b45a]" />
                    <span>Colocar TV em espera</span>
                  </button>
                </div>
              </section>

              <section className="surface-card rounded-2xl p-5 space-y-3">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                  Programação Oficial (13 Quadros)
                </p>
                <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
                  {ATTRACTIONS.map((item) => {
                    const comp = evaluateAttractionCompletion(
                      item.id,
                      showStates,
                      drawParticipants
                    );
                    const active = liveAttraction === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busy}
                        onClick={() => selectAttraction(item.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#d8b45a]/15 border-[#d8b45a] text-[#f7f2e6]'
                            : 'bg-[#071915] border-white/10 text-[#c8d4ce] hover:border-[#d8b45a]/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            <span className="font-mono-code text-[#d8b45a] mr-1.5">
                              {item.orderLabel}
                            </span>
                            {item.name}
                          </div>
                        </div>
                        {comp.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#48c78e] shrink-0" />
                        ) : active ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#f0d58b] shrink-0">
                            No ar
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>
            </aside>

            {/* Right column: Active attraction controls + live compact ranking */}
            <div className="lg:col-span-8 space-y-6">
              {liveAttraction === 'karaoke' && (
                <KaraokePanel
                  game={showStates.karaoke}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setOnAir={setOnAir}
                  setTvDisplay={setTvDisplay}
                  askConfirm={askConfirm}
                />
              )}

              {liveAttraction === 'continue' && (
                <ContinuePanel
                  game={showStates.continueGame}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setOnAir={setOnAir}
                  setTvDisplay={setTvDisplay}
                  askConfirm={askConfirm}
                />
              )}

              {liveAttraction === 'dance' && (
                <DancePanel
                  game={showStates.danceGame}
                  danceNow={danceNow}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'quiz' && (
                <QuizPanel
                  quizGame={showStates.quizGame}
                  quizNow={quizNow}
                  participants={participants}
                  quizClaims={quizClaims}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setTvDisplay={setTvDisplay}
                />
              )}

              {liveAttraction === 'mystery' && (
                <MysteryPanel
                  game={showStates.mysteryGame}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'pontinhos' && (
                <PontinhosPanel
                  game={showStates.pontinhosGame}
                  participants={participants}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  askConfirm={askConfirm}
                />
              )}

              {liveAttraction === 'who-knows' && (
                <WhoKnowsAdmin
                  game={showStates.whoKnowsGame}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'artist' && (
                <ArtistPanel
                  game={showStates.artistGame}
                  artistSecret={artistSecret}
                  artistBank={artistBank}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'bomb' && (
                <BombRelogioAdmin
                  game={showStates.bombGame}
                  now={bombNow}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'pool' && (
                <PoolPanel
                  game={showStates.poolGame}
                  drawParticipants={drawParticipants}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                />
              )}

              {liveAttraction === 'amigo-secreto' && (
                <CeremonialAttractionPanel
                  id="amigo-secreto"
                  orderLabel="11"
                  title="Amigo Secreto"
                  description="Momento especial de confraternização e troca de presentes previsto para acontecer após a meia-noite."
                  state={showStates.amigoSecretoGame}
                  docId="amigo-secreto"
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setOnAir={setOnAir}
                  setTvDisplay={setTvDisplay}
                />
              )}

              {liveAttraction === 'momento-coracao' && (
                <CeremonialAttractionPanel
                  id="momento-coracao"
                  orderLabel="12"
                  title="Momento do Coração"
                  description="Quadro especial de caráter emocional e familiar reunindo toda a família antes do Grande Campeão."
                  state={showStates.momentoCoracaoGame}
                  docId="momento-coracao"
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setOnAir={setOnAir}
                  setTvDisplay={setTvDisplay}
                />
              )}

              {liveAttraction === 'grande-campeao' && (
                <GrandeCampeaoPanel
                  grandChampionPublic={showStates.grandChampionPublic}
                  ranking={ranking}
                  busy={busy}
                  setBusy={setBusy}
                  setNotice={setNotice}
                  setOnAir={setOnAir}
                  setTvDisplay={setTvDisplay}
                  askConfirm={askConfirm}
                />
              )}

              {liveAttraction === 'none' && (
                <section className="surface-card rounded-2xl p-8 text-center space-y-4">
                  <Sparkles className="w-10 h-10 text-[#d8b45a] mx-auto" />
                  <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                    Transmissão em pausa
                  </h2>
                  <p className="text-sm text-[#b6c4be]">
                    Selecione uma das 13 atrações na coluna ao lado para iniciar no palco.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectAttraction('karaoke')}
                    className="px-5 py-2.5 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm cursor-pointer"
                  >
                    Iniciar 01 · Karaokê Show
                  </button>
                </section>
              )}

              {/* Compact Live Ranking Summary */}
              <section className="surface-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
                      Classificação Geral (Inclui 0 pts · Empates preservados)
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#f7f2e6]">
                      Placar Ao Vivo
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('ranking')}
                    className="text-xs font-bold text-[#f0d58b] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver detalhes</span>
                  </button>
                </div>
                {ranking.length === 0 ? (
                  <p className="text-xs text-[#b6c4be]">
                    Cadastre participantes para visualizar a classificação geral.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ranking.slice(0, 8).map((person) => (
                      <div
                        key={person.id}
                        className="inset-card rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono-code tabular-nums text-xs font-bold text-[#d8b45a] w-6">
                            {String(person.rank).padStart(2, '0')}º
                          </span>
                          <Avatar name={person.name} photoUrl={person.photoUrl} sizeClass="w-7 h-7" textSizeClass="text-[10px]" />
                          <span className="text-xs font-semibold text-[#f7f2e6] truncate">
                            {person.name}
                          </span>
                        </div>
                        <strong className="font-mono-code tabular-nums text-xs text-[#f0d58b]">
                          {person.points} pts
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {section === 'participants' && (
          <ParticipantManager
            participants={participants}
            quizPins={quizPins}
            quizClaims={quizClaims}
            quizUserLocks={quizUserLocks}
            busy={busy}
            setBusy={setBusy}
            setNotice={setNotice}
            askConfirm={askConfirm}
          />
        )}

        {section === 'ranking' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                    Classificação Oficial
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                    Ranking Completo ({ranking.length})
                  </h2>
                </div>
                <Trophy className="w-6 h-6 text-[#d8b45a]" />
              </div>

              {ranking.length === 0 ? (
                <p className="text-sm text-[#b6c4be]">
                  Nenhum participante competitivo ativo cadastrado.
                </p>
              ) : (
                <div className="space-y-2">
                  {ranking.map((person) => (
                    <div
                      key={person.id}
                      className="inset-card rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-code tabular-nums text-sm font-bold text-[#d8b45a] w-8">
                          {String(person.rank).padStart(2, '0')}º
                        </span>
                        <Avatar name={person.name} photoUrl={person.photoUrl} sizeClass="w-9 h-9" />
                        <span className="font-semibold text-sm text-[#f7f2e6] truncate">
                          {person.name}
                        </span>
                      </div>
                      <strong className="font-mono-code tabular-nums text-base text-[#f0d58b]">
                        {person.points} pts
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                  Auditoria de Lançamentos
                </p>
                <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                  Histórico Confirmado ({confirmedScores.length})
                </h2>
              </div>

              {confirmedScores.length === 0 ? (
                <p className="text-sm text-[#b6c4be]">
                  Nenhuma pontuação confirmada até o momento.
                </p>
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {confirmedScores.map((s) => (
                    <div
                      key={s.id}
                      className="inset-card rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#f7f2e6] truncate">
                          {s.participantName}
                        </p>
                        <p className="text-xs text-[#b6c4be]">
                          {getScoreAttractionLabel(s.attraction)}
                        </p>
                      </div>
                      <strong className="font-mono-code tabular-nums text-[#f0d58b]">
                        +{Number(s.points || 0)} pts
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {section === 'system' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="surface-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#48c78e]" />
                <h2 className="font-display text-xl font-bold text-[#f7f2e6]">
                  Ensaio e Simulação do Pódio
                </h2>
              </div>
              <p className="text-sm text-[#b6c4be]">
                Ferramentas seguras para testar o Grande Campeão com 14 participantes e limpar registros de teste antes da festa.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateSimulation}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer"
                >
                  Criar simulação do Grande Campeão (14 pessoas)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRemoveSimulation}
                  className="w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
                >
                  Remover simulação do Grande Campeão
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCleanTestData}
                  className="w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
                >
                  Limpar &quot;Participante Teste&quot;
                </button>
              </div>
            </section>

            <section className="surface-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-5 h-5 text-[#ffb3ba]" />
                <h2 className="font-display text-xl font-bold text-[#f7f2e6]">
                  Reinício e Manutenção do Evento
                </h2>
              </div>
              <p className="text-sm text-[#b6c4be]">
                Controles administrativos protegidos por confirmação dupla para reiniciar pontuações ou todo o evento.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearScores}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#a62c38]/50 bg-[#a62c38]/15 text-sm font-bold text-[#ffb3ba] hover:bg-[#a62c38]/25 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Zerar apenas pontuações do ranking</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetPreservingParticipants}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#a62c38]/50 bg-[#a62c38]/15 text-sm font-bold text-[#ffb3ba] hover:bg-[#a62c38]/25 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Resetar atrações e pontos (preserva participantes)</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFullReset}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#a62c38] text-white text-sm font-bold hover:bg-[#be3644] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Reset total do banco (apaga participantes e pontos)</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 py-4 text-center text-[11px] uppercase tracking-[0.22em] text-[#9fb1aa]">
        Natal Show 2026 · A 1ª Gincana em Família · A Noite é Nossa
      </footer>

      <ConfirmActionModal
        dialog={dialog}
        busy={busy}
        onClose={() => setDialog(null)}
      />
    </div>
  );
};
