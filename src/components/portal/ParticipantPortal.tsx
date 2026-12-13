import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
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
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../../firebase';
import { isPresenterParticipant } from '../../config/attractions';
import { INITIAL_QUIZ } from '../../data/initialStates';
import { QUIZ_QUESTIONS } from '../../data/quizQuestions';
import type {
  Participant,
  QuizResponseRecord,
  QuizState,
  QuizUserLockRecord,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';

function getDeadlineMs(deadline: QuizState['deadline']): number {
  if (!deadline) return 0;
  if (typeof deadline === 'number') return deadline;
  if (deadline instanceof Date) return deadline.getTime();
  if (typeof (deadline as { toMillis?: () => number }).toMillis === 'function') {
    return (deadline as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const ParticipantPortal: React.FC = () => {
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const prefillPid = initialParams.get('pid') || '';
  const prefillCode = (initialParams.get('code') || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [quizGame, setQuizGame] = useState<QuizState>(INITIAL_QUIZ);
  const [userLock, setUserLock] = useState<QuizUserLockRecord | null>(null);
  const [lockLoaded, setLockLoaded] = useState(false);
  const [existingResponse, setExistingResponse] = useState<QuizResponseRecord | null>(null);

  const [selectedPid, setSelectedPid] = useState(prefillPid);
  const [pinInput, setPinInput] = useState(prefillCode);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubParticipants = onSnapshot(
      query(collection(db, 'participants'), orderBy('name', 'asc')),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Participant, 'id'>) }))
          .filter((p) => p.active !== false && !isPresenterParticipant(p));
        setParticipants(list);
      }
    );

    const unsubQuiz = onSnapshot(doc(db, 'shows', 'quiz'), (snap) => {
      setQuizGame(
        snap.exists()
          ? { ...INITIAL_QUIZ, ...(snap.data() as Partial<QuizState>) }
          : INITIAL_QUIZ
      );
    });

    return () => {
      unsubParticipants();
      unsubQuiz();
    };
  }, []);

  useEffect(() => {
    if (!selectedPid && participants.length > 0 && prefillPid) {
      if (participants.some((p) => p.id === prefillPid)) {
        setSelectedPid(prefillPid);
      }
    }
  }, [participants, prefillPid, selectedPid]);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setUserLock(null);
      setLockLoaded(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'quizUserLocks', user.uid),
      (snap) => {
        setUserLock(
          snap.exists() ? (snap.data() as QuizUserLockRecord) : null
        );
        setLockLoaded(true);
      },
      () => {
        setUserLock(null);
        setLockLoaded(true);
      }
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user || !userLock?.participantId || !quizGame.questionId) {
      setExistingResponse(null);
      return;
    }
    const responseId = `${quizGame.questionId}_${userLock.participantId}`;
    const unsub = onSnapshot(
      doc(db, 'quizResponses', responseId),
      (snap) => {
        setExistingResponse(
          snap.exists() ? (snap.data() as QuizResponseRecord) : null
        );
      },
      () => setExistingResponse(null)
    );
    return () => unsub();
  }, [user, userLock?.participantId, quizGame.questionId]);

  useEffect(() => {
    if (quizGame.phase !== 'answering') return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [quizGame.phase]);

  async function handleGoogleLogin() {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível concluir o login Google.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleClaimParticipant(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !user.emailVerified) return;

    const person = participants.find((p) => p.id === selectedPid);
    const cleanCode = pinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (!person) {
      setErrorMsg('Selecione o seu nome na lista de participantes.');
      return;
    }
    if (cleanCode.length < 6) {
      setErrorMsg('Informe o PIN pessoal completo (6 caracteres) fornecido pelo administrador.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'quizClaims', person.id), {
        uid: user.uid,
        participantId: person.id,
        participantName: person.name,
        accessCode: cleanCode,
        claimedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'quizUserLocks', user.uid), {
        uid: user.uid,
        participantId: person.id,
        participantName: person.name,
        lockedAt: serverTimestamp(),
      });
      await batch.commit();
      setInfoMsg(`Identidade confirmada para ${person.name}!`);
    } catch {
      setErrorMsg(
        'PIN incorreto ou este participante já foi vinculado a outra conta Google. Peça ao administrador para conferir seu código ou liberar o vínculo.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(answerIndex: number) {
    if (
      busy ||
      !user ||
      !userLock ||
      quizGame.phase !== 'answering' ||
      !quizGame.questionId ||
      existingResponse
    ) {
      return;
    }
    const dl = getDeadlineMs(quizGame.deadline);
    if (dl > 0 && Date.now() >= dl) {
      setErrorMsg('O tempo de 10 segundos desta pergunta já se encerrou.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const responseId = `${quizGame.questionId}_${userLock.participantId}`;
      await setDoc(doc(db, 'quizResponses', responseId), {
        uid: user.uid,
        questionId: quizGame.questionId,
        participantId: userLock.participantId,
        participantName: userLock.participantName,
        answerIndex,
        createdAt: serverTimestamp(),
      });
    } catch {
      setErrorMsg('Não foi possível registrar sua resposta (tempo encerrado ou resposta já enviada).');
    } finally {
      setBusy(false);
    }
  }

  const deadlineMs = getDeadlineMs(quizGame.deadline);
  const remainingSec =
    quizGame.phase === 'answering' && deadlineMs > 0
      ? Math.max(0, Math.ceil((deadlineMs - now) / 1000))
      : 0;
  const timeExpired = quizGame.phase === 'answering' && deadlineMs > 0 && now >= deadlineMs;

  const lockedParticipant = participants.find((p) => p.id === userLock?.participantId);
  const myResult = (quizGame.results || []).find(
    (r) => r.participantId === userLock?.participantId
  );

  return (
    <div className="min-h-screen stage-backdrop px-4 py-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        <header className="text-center space-y-1">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#d8b45a] font-bold">
            Portal do Participante · Quiz Oficial
          </p>
          <h1 className="font-display text-3xl font-bold text-[#f7f2e6]">
            NATAL SHOW <span className="text-[#d8b45a]">2026</span>
          </h1>
        </header>

        {errorMsg && (
          <div className="rounded-xl border border-[#a62c38]/60 bg-[#a62c38]/20 px-4 py-3 text-sm text-[#ffb3ba]">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="rounded-xl border border-[#48c78e]/50 bg-[#48c78e]/15 px-4 py-3 text-sm text-[#9bf0c9]">
            {infoMsg}
          </div>
        )}

        {!authReady ? (
          <section className="surface-card rounded-2xl p-6 text-center text-sm text-[#b6c4be]">
            Carregando sessão...
          </section>
        ) : !user ? (
          <section className="surface-card rounded-2xl p-6 space-y-4 text-center">
            <ShieldCheck className="w-10 h-10 text-[#d8b45a] mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
              Entre com sua conta Google
            </h2>
            <p className="text-sm text-[#b6c4be] leading-relaxed">
              Para proteger o Quiz contra respostas em nome de outro familiar, confirme sua conta Google e digite seu PIN pessoal.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>Entrar com Google</span>
            </button>
          </section>
        ) : !user.emailVerified ? (
          <section className="surface-card rounded-2xl p-6 space-y-4 text-center">
            <h2 className="font-display text-xl font-bold text-[#ffb3ba]">
              Conta sem e-mail verificado
            </h2>
            <p className="text-sm text-[#b6c4be]">
              Entre com uma conta Google verificada para responder ao Quiz.
            </p>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-[#f7f2e6] cursor-pointer"
            >
              Trocar conta
            </button>
          </section>
        ) : !lockLoaded ? (
          <section className="surface-card rounded-2xl p-6 text-center text-sm text-[#b6c4be]">
            Verificando vínculo do participante...
          </section>
        ) : !userLock ? (
          <form
            onSubmit={handleClaimParticipant}
            className="surface-card rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#48c78e] font-bold">
                  Google conectado
                </p>
                <p className="text-xs text-[#c8d4ce] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="p-2 rounded-lg bg-white/5 text-[#b6c4be] hover:text-[#f7f2e6] cursor-pointer"
                title="Sair"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#d8b45a]">
                1. Selecione seu nome
              </label>
              <select
                value={selectedPid}
                onChange={(e) => setSelectedPid(e.target.value)}
                required
                className="w-full rounded-xl bg-[#071915] border border-white/15 px-3.5 py-3 text-sm text-[#f7f2e6] focus:outline-none focus:border-[#d8b45a]"
              >
                <option value="">Escolha seu nome...</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#d8b45a] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>2. Digite seu PIN pessoal</span>
              </label>
              <input
                type="text"
                value={pinInput}
                onChange={(e) =>
                  setPinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                maxLength={12}
                placeholder="Ex.: K7M9P2"
                required
                className="w-full rounded-xl bg-[#071915] border border-white/15 px-3.5 py-3 font-mono-code tracking-widest text-base text-[#f0d58b] uppercase focus:outline-none focus:border-[#d8b45a]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] cursor-pointer disabled:opacity-50"
            >
              Confirmar meu acesso ao Quiz
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Locked Identity Card */}
            <section className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  name={lockedParticipant?.name || userLock.participantName}
                  photoUrl={lockedParticipant?.photoUrl}
                  sizeClass="w-11 h-11"
                />
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-[#48c78e] font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Sessão autenticada e vinculada</span>
                  </p>
                  <p className="font-display text-lg font-bold text-[#f7f2e6] truncate">
                    {lockedParticipant?.name || userLock.participantName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                title="Sair da conta Google"
                className="p-2 rounded-lg bg-white/5 text-[#b6c4be] hover:text-[#f7f2e6] cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </section>

            {/* Quiz Stage */}
            <section className="surface-card rounded-2xl p-5 space-y-4">
              {quizGame.phase === 'idle' && (
                <div className="text-center py-6 space-y-2">
                  <Clock className="w-9 h-9 text-[#d8b45a] mx-auto" />
                  <h2 className="font-display text-xl font-bold text-[#f7f2e6]">
                    Tudo pronto!
                  </h2>
                  <p className="text-sm text-[#b6c4be]">
                    Aguarde o administrador sortear a 1ª pergunta na tela da TV.
                  </p>
                </div>
              )}

              {quizGame.phase === 'waiting' && (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                    Pergunta {quizGame.questionNumber} de {QUIZ_QUESTIONS.length}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#f7f2e6]">
                    Olhe para a TV!
                  </h2>
                  <p className="text-sm text-[#b6c4be]">
                    O administrador vai liberar o cronômetro de 10 segundos em instantes.
                  </p>
                </div>
              )}

              {(quizGame.phase === 'answering' || quizGame.phase === 'revealed') && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
                      Pergunta {quizGame.questionNumber}/{QUIZ_QUESTIONS.length}
                    </span>
                    <strong
                      className={`font-mono-code tabular-nums text-xl ${
                        remainingSec <= 3 && remainingSec > 0
                          ? 'text-[#ffb3ba]'
                          : 'text-[#f0d58b]'
                      }`}
                    >
                      {timeExpired ? 'Tempo encerrado' : `${remainingSec}s`}
                    </strong>
                  </div>

                  <h2 className="font-display text-xl font-bold text-[#f7f2e6] leading-snug">
                    {quizGame.question}
                  </h2>

                  <div className="space-y-2.5">
                    {(quizGame.options || []).map((opt, idx) => {
                      const chosen = existingResponse?.answerIndex === idx;
                      const locked = Boolean(existingResponse) || timeExpired || busy;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={locked}
                          onClick={() => submitAnswer(idx)}
                          className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors flex items-center gap-3 ${
                            chosen
                              ? 'bg-[#d8b45a] text-[#051613] border-[#f0d58b] font-bold'
                              : 'bg-[#071915] text-[#f7f2e6] border-white/15 hover:border-[#d8b45a]/60'
                          } disabled:cursor-not-allowed disabled:opacity-75 cursor-pointer`}
                        >
                          <span className="font-mono-code font-bold shrink-0">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {existingResponse && (
                    <div className="rounded-xl border border-[#48c78e]/45 bg-[#48c78e]/15 px-4 py-3 text-xs font-bold text-[#9bf0c9] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Resposta registrada! Aguardando a próxima pergunta.</span>
                    </div>
                  )}
                </div>
              )}

              {quizGame.phase === 'finished' && (
                <div className="space-y-4">
                  <div className="text-center space-y-1">
                    <p className="text-xs uppercase tracking-[0.22em] text-[#48c78e] font-bold">
                      Quiz Finalizado
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                      Sua Pontuação: {myResult?.points ?? 0} pts
                    </h2>
                    <p className="text-xs text-[#b6c4be]">
                      {myResult?.correctAnswers ?? 0} acerto(s) em{' '}
                      {myResult?.answeredQuestions ?? 0} pergunta(s) respondida(s)
                    </p>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1 pt-2 border-t border-white/10">
                    {(quizGame.answerKey || []).map((entry) => (
                      <div
                        key={entry.questionNumber}
                        className="inset-card rounded-xl p-3 text-xs space-y-1"
                      >
                        <p className="text-[#c8d4ce] font-semibold">
                          {entry.questionNumber}. {entry.question}
                        </p>
                        <p className="text-[#48c78e] font-bold">
                          Resposta: {String.fromCharCode(65 + entry.correctIndex)} ·{' '}
                          {entry.correctAnswer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
