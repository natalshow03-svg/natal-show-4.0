import { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, ShieldAlert, Tv, UserCheck } from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  firebaseConfigured,
  googleProvider,
  testConnection,
} from './firebase';
import {
  INITIAL_ALL_SHOW_STATES,
  INITIAL_ARTIST,
  INITIAL_BOMB,
  INITIAL_CEREMONIAL,
  INITIAL_CONTINUE,
  INITIAL_DANCE,
  INITIAL_GRAND_CHAMPION_PUBLIC,
  INITIAL_KARAOKE,
  INITIAL_LIVE_CONTROL,
  INITIAL_MYSTERY,
  INITIAL_PONTINHOS,
  INITIAL_POOL,
  INITIAL_QUIZ,
  INITIAL_WHO_KNOWS,
} from './data/initialStates';
import type {
  AllShowStates,
  ArtistBankItem,
  ArtistState,
  BombState,
  CeremonialAttractionState,
  ContinueState,
  DanceState,
  GrandChampionPublicState,
  KaraokeState,
  LiveControlState,
  MysteryState,
  Participant,
  PontinhosState,
  PoolState,
  QuizClaimRecord,
  QuizPinRecord,
  QuizState,
  QuizUserLockRecord,
  ScoreRecord,
  WhoKnowsState,
} from './types/natalShow';
import {
  AdminDashboard,
} from './components/admin/AdminDashboard';
import { buildBombNextState } from './components/admin/BombRelogioAdmin';
import { ParticipantPortal } from './components/portal/ParticipantPortal';
import { TvScreen } from './components/tv/TvScreen';

function getInitialRoute(): 'admin' | 'tv' | 'portal' {
  const params = new URLSearchParams(window.location.search);
  if (params.get('participar') === '1') return 'portal';
  if (params.get('tv') === '1') return 'tv';
  return 'admin';
}

export default function App() {
  const route = getInitialRoute();

  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdminDocActive, setIsAdminDocActive] = useState(false);
  const [adminCheckReady, setAdminCheckReady] = useState(false);
  const [authError, setAuthError] = useState('');

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [showStates, setShowStates] = useState<AllShowStates>(INITIAL_ALL_SHOW_STATES);

  const [artistSecret, setArtistSecret] = useState<{
    artistName?: string;
    category?: string;
  }>({});
  const [artistBank, setArtistBank] = useState<ArtistBankItem[]>([]);
  const [quizPins, setQuizPins] = useState<QuizPinRecord[]>([]);
  const [quizClaims, setQuizClaims] = useState<QuizClaimRecord[]>([]);
  const [quizUserLocks, setQuizUserLocks] = useState<QuizUserLockRecord[]>([]);

  const [danceNow, setDanceNow] = useState(() => Date.now());
  const [bombNow, setBombNow] = useState(() => Date.now());
  const [quizNow, setQuizNow] = useState(() => Date.now());

  const bombAutoLockRef = useRef<string>('');

  const isBootstrappedAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const isAdmin = Boolean(user?.emailVerified) && (isBootstrappedAdmin || isAdminDocActive);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    if (route === 'portal') return;
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthChecked(true);
    });
    return () => unsub();
  }, [route]);

  useEffect(() => {
    if (route !== 'admin') return;
    if (!user || !user.emailVerified) {
      setIsAdminDocActive(false);
      setAdminCheckReady(true);
      return;
    }
    if (isBootstrappedAdmin) {
      setIsAdminDocActive(true);
      setAdminCheckReady(true);
      return;
    }
    setAdminCheckReady(false);
    const unsub = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        setIsAdminDocActive(snap.exists() && snap.data()?.active === true);
        setAdminCheckReady(true);
      },
      () => {
        setIsAdminDocActive(false);
        setAdminCheckReady(true);
      }
    );
    return () => unsub();
  }, [route, user, isBootstrappedAdmin]);

  // Public listeners for TV or authorized Admin
  useEffect(() => {
    if (route === 'portal') return;
    if (route === 'admin' && !isAdmin) return;

    const unsubParticipants = onSnapshot(
      query(collection(db, 'participants'), orderBy('name', 'asc')),
      (snap) => {
        setParticipants(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Participant, 'id'>),
          }))
        );
      }
    );

    const unsubScores = onSnapshot(collection(db, 'scores'), (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ScoreRecord, 'id'>),
      }));
      list.sort((a, b) => {
        const at =
          typeof (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis ===
          'function'
            ? (a.createdAt as { toMillis: () => number }).toMillis()
            : 0;
        const bt =
          typeof (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis ===
          'function'
            ? (b.createdAt as { toMillis: () => number }).toMillis()
            : 0;
        return at - bt;
      });
      setScores(list);
    });

    const unsubLive = onSnapshot(doc(db, 'shows', 'live-control'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_LIVE_CONTROL, ...(snap.data() as Partial<LiveControlState>) }
        : INITIAL_LIVE_CONTROL;
      setShowStates((prev) => ({ ...prev, liveControl: val }));
    });

    const unsubKaraoke = onSnapshot(doc(db, 'shows', 'karaoke'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_KARAOKE, ...(snap.data() as Partial<KaraokeState>) }
        : INITIAL_KARAOKE;
      setShowStates((prev) => ({ ...prev, karaoke: val }));
    });

    const unsubContinue = onSnapshot(doc(db, 'shows', 'continue-cantando'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_CONTINUE, ...(snap.data() as Partial<ContinueState>) }
        : INITIAL_CONTINUE;
      setShowStates((prev) => ({ ...prev, continueGame: val }));
    });

    const unsubDance = onSnapshot(doc(db, 'shows', 'danca-congelante'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_DANCE, ...(snap.data() as Partial<DanceState>) }
        : INITIAL_DANCE;
      setShowStates((prev) => ({ ...prev, danceGame: val }));
    });

    const unsubQuiz = onSnapshot(doc(db, 'shows', 'quiz'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_QUIZ, ...(snap.data() as Partial<QuizState>) }
        : INITIAL_QUIZ;
      setShowStates((prev) => ({ ...prev, quizGame: val }));
    });

    const unsubMystery = onSnapshot(doc(db, 'shows', 'caixa-misteriosa'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_MYSTERY, ...(snap.data() as Partial<MysteryState>) }
        : INITIAL_MYSTERY;
      setShowStates((prev) => ({ ...prev, mysteryGame: val }));
    });

    const unsubPontinhos = onSnapshot(doc(db, 'shows', 'jogo-dos-pontinhos'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_PONTINHOS, ...(snap.data() as Partial<PontinhosState>) }
        : INITIAL_PONTINHOS;
      setShowStates((prev) => ({ ...prev, pontinhosGame: val }));
    });

    const unsubWhoKnows = onSnapshot(doc(db, 'shows', 'quem-conhece-quem'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_WHO_KNOWS, ...(snap.data() as Partial<WhoKnowsState>) }
        : INITIAL_WHO_KNOWS;
      setShowStates((prev) => ({ ...prev, whoKnowsGame: val }));
    });

    const unsubArtist = onSnapshot(doc(db, 'shows', 'artista-misterioso'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_ARTIST, ...(snap.data() as Partial<ArtistState>) }
        : INITIAL_ARTIST;
      setShowStates((prev) => ({ ...prev, artistGame: val }));
    });

    const unsubBomb = onSnapshot(doc(db, 'shows', 'bomba-relogio-natal'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_BOMB, ...(snap.data() as Partial<BombState>) }
        : INITIAL_BOMB;
      setShowStates((prev) => ({ ...prev, bombGame: val }));
    });

    const unsubPool = onSnapshot(doc(db, 'shows', 'sinuca'), (snap) => {
      const val = snap.exists()
        ? { ...INITIAL_POOL, ...(snap.data() as Partial<PoolState>) }
        : INITIAL_POOL;
      setShowStates((prev) => ({ ...prev, poolGame: val }));
    });

    const unsubAmigo = onSnapshot(doc(db, 'shows', 'amigo-secreto'), (snap) => {
      const val = snap.exists()
        ? {
            ...INITIAL_CEREMONIAL,
            ...(snap.data() as Partial<CeremonialAttractionState>),
          }
        : INITIAL_CEREMONIAL;
      setShowStates((prev) => ({ ...prev, amigoSecretoGame: val }));
    });

    const unsubCoracao = onSnapshot(doc(db, 'shows', 'momento-coracao'), (snap) => {
      const val = snap.exists()
        ? {
            ...INITIAL_CEREMONIAL,
            ...(snap.data() as Partial<CeremonialAttractionState>),
          }
        : INITIAL_CEREMONIAL;
      setShowStates((prev) => ({ ...prev, momentoCoracaoGame: val }));
    });

    const unsubGrand = onSnapshot(doc(db, 'shows', 'grande-campeao-public'), (snap) => {
      const val = snap.exists()
        ? {
            ...INITIAL_GRAND_CHAMPION_PUBLIC,
            ...(snap.data() as Partial<GrandChampionPublicState>),
          }
        : INITIAL_GRAND_CHAMPION_PUBLIC;
      setShowStates((prev) => ({ ...prev, grandChampionPublic: val }));
    });

    return () => {
      unsubParticipants();
      unsubScores();
      unsubLive();
      unsubKaraoke();
      unsubContinue();
      unsubDance();
      unsubQuiz();
      unsubMystery();
      unsubPontinhos();
      unsubWhoKnows();
      unsubArtist();
      unsubBomb();
      unsubPool();
      unsubAmigo();
      unsubCoracao();
      unsubGrand();
    };
  }, [route, isAdmin]);

  // Admin-only private & Quiz PIN/Claim listeners
  useEffect(() => {
    if (route !== 'admin' || !isAdmin) return;

    const unsubSecret = onSnapshot(doc(db, 'private', 'artist-misterioso'), (snap) => {
      setArtistSecret(
        snap.exists()
          ? (snap.data() as { artistName?: string; category?: string })
          : {}
      );
    });

    const unsubBank = onSnapshot(doc(db, 'private', 'artist-bank'), (snap) => {
      const artists = snap.exists() ? snap.data()?.artists : [];
      setArtistBank(Array.isArray(artists) ? (artists as ArtistBankItem[]) : []);
    });

    const unsubPins = onSnapshot(collection(db, 'quizPins'), (snap) => {
      setQuizPins(snap.docs.map((d) => d.data() as QuizPinRecord));
    });

    const unsubClaims = onSnapshot(collection(db, 'quizClaims'), (snap) => {
      setQuizClaims(snap.docs.map((d) => d.data() as QuizClaimRecord));
    });

    const unsubLocks = onSnapshot(collection(db, 'quizUserLocks'), (snap) => {
      setQuizUserLocks(snap.docs.map((d) => d.data() as QuizUserLockRecord));
    });

    return () => {
      unsubSecret();
      unsubBank();
      unsubPins();
      unsubClaims();
      unsubLocks();
    };
  }, [route, isAdmin]);

  // Live countdown tickers
  useEffect(() => {
    if (showStates.danceGame.status !== 'active' || !showStates.danceGame.endsAt) return;
    const timer = window.setInterval(() => setDanceNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [showStates.danceGame.status, showStates.danceGame.endsAt]);

  useEffect(() => {
    if (!['active', 'revealing'].includes(showStates.bombGame.status)) return;
    const timer = window.setInterval(() => setBombNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [showStates.bombGame.status]);

  useEffect(() => {
    if (showStates.quizGame.phase !== 'answering') return;
    const timer = window.setInterval(() => setQuizNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [showStates.quizGame.phase]);

  // Admin-driven automatic transitions for Bomb Relogio (timeout & 3s answer reveal)
  useEffect(() => {
    if (route !== 'admin' || !isAdmin) return;
    const bomb = showStates.bombGame;
    if (!bomb.currentParticipantId) return;

    if (bomb.status === 'active' && bomb.endsAt && bombNow >= Number(bomb.endsAt)) {
      const lockKey = `timeout_${bomb.currentParticipantId}_${bomb.currentIndex}`;
      if (bombAutoLockRef.current === lockKey) return;
      bombAutoLockRef.current = lockKey;

      const scoreRef = doc(collection(db, 'scores'));
      void runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = snap.data() as BombState;
        if (current.status !== 'active' || !current.currentParticipantId) return;
        if (Date.now() < Number(current.endsAt || 0)) return;

        const pid = current.currentParticipantId;
        const contestant = (current.contestants || []).find((p) => p.id === pid);
        const pts = Number(current.participantPoints?.[pid] || 0);
        const scoredIds = current.scoredParticipantIds || [];

        if (!scoredIds.includes(pid) && pts > 0 && contestant) {
          tx.set(scoreRef, {
            attraction: 'bomba-relogio-natal',
            participantId: pid,
            participantName: contestant.name,
            points: pts,
            confirmed: true,
            createdAt: serverTimestamp(),
          });
        }
        const curQ = current.questions?.[current.questionIndex];
        const nextBase: BombState = {
          ...current,
          questionIndex: Number(current.questionIndex || 0) + 1,
          usedQuestionIds: curQ
            ? [...new Set([...(current.usedQuestionIds || []), curQ.id])]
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
    } else if (
      bomb.status === 'revealing' &&
      bomb.revealUntil &&
      bombNow >= Number(bomb.revealUntil)
    ) {
      const lockKey = `reveal_${bomb.currentParticipantId}_${bomb.questionIndex}_${bomb.revealUntil}`;
      if (bombAutoLockRef.current === lockKey) return;
      bombAutoLockRef.current = lockKey;

      const scoreRef = doc(collection(db, 'scores'));
      void runTransaction(db, async (tx) => {
        const ref = doc(db, 'shows', 'bomba-relogio-natal');
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const current = snap.data() as BombState;
        if (current.status !== 'revealing' || !current.currentParticipantId) return;
        if (Date.now() < Number(current.revealUntil || 0)) return;

        const nextQIdx = Number(current.questionIndex || 0) + 1;
        const remMs = Number(current.remainingMs || 0);
        const hasNextQ = Boolean(current.questions?.[nextQIdx]);

        if (remMs > 0 && hasNextQ) {
          tx.update(ref, {
            status: 'active',
            phase: 'playing',
            questionIndex: nextQIdx,
            endsAt: Date.now() + remMs,
            selectedAnswer: null,
            correctAnswer: null,
            lastAnswerCorrect: null,
            revealUntil: null,
            updatedAt: serverTimestamp(),
          });
          return;
        }

        const pid = current.currentParticipantId;
        const contestant = (current.contestants || []).find((p) => p.id === pid);
        const pts = Number(current.participantPoints?.[pid] || 0);
        const scoredIds = current.scoredParticipantIds || [];

        if (!scoredIds.includes(pid) && pts > 0 && contestant) {
          tx.set(scoreRef, {
            attraction: 'bomba-relogio-natal',
            participantId: pid,
            participantName: contestant.name,
            points: pts,
            confirmed: true,
            createdAt: serverTimestamp(),
          });
        }
        const next = buildBombNextState(
          { ...current, questionIndex: nextQIdx },
          current.participantPoints || {},
          current.declinedIds || []
        );
        tx.update(ref, {
          ...next,
          scoredParticipantIds: [...new Set([...scoredIds, pid])],
          updatedAt: serverTimestamp(),
        });
      });
    }
  }, [route, isAdmin, showStates.bombGame, bombNow]);

  if (!firebaseConfigured) {
    return (
      <div className="min-h-screen stage-backdrop flex items-center justify-center p-6 text-center">
        <div className="surface-card rounded-2xl p-8 max-w-md space-y-3">
          <h1 className="font-display text-2xl font-bold text-[#f0d58b]">
            Configuração Firebase ausente
          </h1>
          <p className="text-sm text-[#c8d4ce]">
            Conclua a configuração do Firebase para inicializar o Natal Show 2026.
          </p>
        </div>
      </div>
    );
  }

  if (route === 'portal') {
    return <ParticipantPortal />;
  }

  if (route === 'tv') {
    return (
      <TvScreen
        participants={participants}
        scores={scores}
        showStates={showStates}
        danceNow={danceNow}
        bombNow={bombNow}
        quizNow={quizNow}
      />
    );
  }

  // Admin gate
  if (!authChecked || (user && !adminCheckReady)) {
    return (
      <div className="min-h-screen stage-backdrop flex items-center justify-center p-6 text-sm text-[#b6c4be]">
        Verificando credenciais do Natal Show 2026...
      </div>
    );
  }

  async function handleAdminSignIn() {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível entrar com sua conta Google.'
      );
    }
  }

  if (!user) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return (
      <div className="min-h-screen stage-backdrop flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl p-8 max-w-md w-full space-y-6 text-center">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
              24 de Dezembro de 2026 · A Noite é Nossa
            </p>
            <h1 className="font-display text-4xl font-bold text-[#f7f2e6]">
              NATAL SHOW <span className="text-[#d8b45a]">2026</span>
            </h1>
            <p className="text-sm text-[#b6c4be]">
              Painel Administrativo Oficial da 1ª Gincana em Família
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-[#a62c38]/60 bg-[#a62c38]/20 px-4 py-3 text-xs text-[#ffb3ba]">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleAdminSignIn}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Entrar como Administrador (Google)</span>
          </button>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-2.5">
            <a
              href={`${base}?tv=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-[#f7f2e6] hover:bg-white/10"
            >
              <Tv className="w-3.5 h-3.5 text-[#d8b45a]" />
              <span>Abrir Smart TV</span>
            </a>
            <a
              href={`${base}?participar=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-[#f7f2e6] hover:bg-white/10"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#48c78e]" />
              <span>Portal do Quiz</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen stage-backdrop flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl p-8 max-w-md w-full space-y-5 text-center">
          <ShieldAlert className="w-12 h-12 text-[#ffb3ba] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#f7f2e6]">
            Acesso Restrito ao Administrador
          </h1>
          <p className="text-sm text-[#b6c4be]">
            A conta <strong className="text-[#f7f2e6]">{user.email}</strong> não possui permissão administrativa para comandar o evento.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair e entrar com outra conta</span>
            </button>
            <a
              href={`${window.location.origin}${window.location.pathname}?participar=1`}
              className="w-full py-2.5 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-[#f7f2e6]"
            >
              Ir para o Portal do Participante (Quiz)
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminDashboard
      userEmail={user.email || ''}
      participants={participants}
      scores={scores}
      showStates={showStates}
      danceNow={danceNow}
      bombNow={bombNow}
      quizNow={quizNow}
      artistSecret={artistSecret}
      artistBank={artistBank}
      quizPins={quizPins}
      quizClaims={quizClaims}
      quizUserLocks={quizUserLocks}
    />
  );
}
