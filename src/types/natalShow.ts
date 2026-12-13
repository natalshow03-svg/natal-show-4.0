import type { Timestamp } from 'firebase/firestore';

export type AttractionId =
  | 'karaoke'
  | 'continue'
  | 'dance'
  | 'quiz'
  | 'mystery'
  | 'pontinhos'
  | 'who-knows'
  | 'artist'
  | 'bomb'
  | 'pool'
  | 'amigo-secreto'
  | 'momento-coracao'
  | 'grande-campeao';

export type LiveAttractionId = AttractionId | 'none';

export type TvViewMode =
  | 'presentation'
  | 'proof'
  | 'rules'
  | 'participants'
  | 'scores'
  | 'ranking'
  | 'off';

export interface Participant {
  id: string;
  name: string;
  photoUrl?: string;
  active: boolean;
  isPresenter?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScoreRecord {
  id: string;
  attraction: string;
  participantId: string;
  participantName: string;
  points: number;
  confirmed: boolean;
  round?: number;
  simulation?: boolean;
  simulationBatch?: string;
  createdAt?: unknown;
}

export interface LiveControlState {
  attraction: LiveAttractionId;
  view: TvViewMode;
  updatedAt?: unknown;
}

export interface KaraokeState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  votes5: number;
  votes1: number;
  votingOpen: boolean;
  skipped: boolean;
  roundComplete: boolean;
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface SongAttempt {
  result: '' | 'correct' | 'wrong';
}

export interface ContinueState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  songs: SongAttempt[];
  roundComplete: boolean;
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface MysteryState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  objects: SongAttempt[];
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface DanceContestant {
  id: string;
  name: string;
  photoUrl?: string;
  accepted: boolean;
  eliminated: boolean;
}

export interface DanceState {
  status: 'idle' | 'selection' | 'active' | 'completed';
  contestants: DanceContestant[];
  drawnIds: string[];
  declinedIds: string[];
  round: number;
  endsAt: number | null;
  confirmed: boolean;
  noWinner: boolean;
  winnerId: string | null;
  winnerName: string;
  winnerIds: string[];
  winnerNames: string[];
  isTie: boolean;
  updatedAt?: unknown;
}

export interface BombQuestion {
  id: number;
  question: string;
  options: string[];
  answer: number;
}

export interface BombRankingEntry {
  id: string;
  name: string;
  points: number;
}

export interface BombState {
  status: 'idle' | 'ready' | 'active' | 'revealing' | 'completed';
  phase: 'idle' | 'waiting' | 'playing' | 'finished';
  contestants: Array<{ id: string; name: string; photoUrl?: string }>;
  currentIndex: number;
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  declinedIds: string[];
  questions: BombQuestion[];
  questionIndex: number;
  usedQuestionIds: number[];
  participantPoints: Record<string, number>;
  scoredParticipantIds: string[];
  totalPoints: number;
  remainingMs: number;
  endsAt: number | null;
  selectedAnswer: number | null;
  correctAnswer: number | null;
  lastAnswerCorrect: boolean | null;
  revealUntil: number | null;
  winnerIds: string[];
  winnerNames: string[];
  finalRanking: BombRankingEntry[];
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface PoolAttempt {
  result: 'correct' | 'wrong';
  points: number;
}

export interface PoolState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  attempts: PoolAttempt[];
  confirmed: boolean;
  points: number;
  updatedAt?: unknown;
}

export interface PontinhosLastResult {
  type: 'correct' | 'wrong';
  participantId: string;
  participantName: string;
  correctWord?: string;
  pointsAwarded: number;
  totalPoints: number;
}

export interface PontinhosState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  word: string;
  clue: string;
  revealedLetters: string[];
  selectedLetters: string[];
  wordValue: number;
  wordRevealed: boolean;
  participantPoints: Record<string, number>;
  usedWords: string[];
  nextParticipantPending: boolean;
  roundComplete?: boolean;
  lastResult: PontinhosLastResult | null;
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface WhoKnowsQuestion {
  id: number;
  question: string;
  options: string[];
}

export interface WhoKnowsHistoryEntry {
  questionId: number;
  chooserId: string | null;
  guesserId: string | null;
  chooserAnswer: number;
  guesserAnswer: number;
  matched: boolean;
  pointsEarned: number;
}

export interface WhoKnowsState {
  status: 'idle' | 'active' | 'final' | 'completed';
  contestants: Array<{ id: string; name: string; photoUrl?: string }>;
  drawnIds: string[];
  round: number;
  questionIndex: number;
  questions: WhoKnowsQuestion[];
  chooserId: string | null;
  guesserId: string | null;
  chooserAnswer: number | null;
  guesserAnswer: number | null;
  points: Record<string, number>;
  history: WhoKnowsHistoryEntry[];
  confirmed: boolean;
  updatedAt?: unknown;
}

export interface ArtistBankItem {
  id: string;
  name: string;
  category: string;
  image: string;
  credit: string;
  license: string;
  source: string;
  licenseUrl: string;
}

export interface ArtistState {
  status: 'idle' | 'active' | 'completed';
  currentParticipantId: string | null;
  currentParticipantName: string;
  currentParticipantPhoto: string;
  drawnIds: string[];
  contestants: Array<{ id: string; name: string; photoUrl?: string }>;
  roundOrder: string[];
  round: number;
  turnIndex: number;
  image: string;
  revealedSquares: number[];
  attemptsLeft: number;
  points: number;
  usedArtistIds: string[];
  nextParticipantPending: boolean;
  confirmed: boolean;
  noWinner: boolean;
  winnerId?: string | null;
  winnerName?: string;
  awardedPoints: number;
  updatedAt?: unknown;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer: string;
}

export interface QuizHistoryEntry {
  questionId: string;
  questionNumber: number;
  question: string;
  options: string[];
}

export interface QuizAnswerKeyEntry {
  questionNumber: number;
  question: string;
  options: string[];
  correctAnswer: string;
  correctIndex: number;
}

export interface QuizResultEntry {
  participantId: string;
  participantName: string;
  correctAnswers: number;
  answeredQuestions: number;
  points: number;
}

export interface QuizState {
  phase: 'idle' | 'waiting' | 'answering' | 'revealed' | 'finished';
  questionId?: string;
  questionNumber: number;
  scoringStartNumber?: number;
  question?: string;
  options?: string[];
  deadline?: Timestamp | number | Date | null;
  usedQuestionIds: string[];
  questionHistory: QuizHistoryEntry[];
  results: QuizResultEntry[];
  answerKey?: QuizAnswerKeyEntry[];
  confirmed?: boolean;
  updatedAt?: unknown;
}

export interface QuizPinRecord {
  participantId: string;
  participantName: string;
  accessCode: string;
  updatedAt?: unknown;
}

export interface QuizClaimRecord {
  uid: string;
  participantId: string;
  participantName: string;
  accessCode: string;
  claimedAt?: unknown;
}

export interface QuizUserLockRecord {
  uid: string;
  participantId: string;
  participantName: string;
  lockedAt?: unknown;
}

export interface QuizResponseRecord {
  uid: string;
  questionId: string;
  participantId: string;
  participantName: string;
  answerIndex: number;
  createdAt?: unknown;
}

export interface CeremonialAttractionState {
  status: 'idle' | 'active' | 'completed';
  confirmed: boolean;
  note?: string;
  updatedAt?: unknown;
}

export interface GrandChampionPublicState {
  phase: 'waiting' | 'suspense' | 'revealed' | 'finished';
  placement: string | null;
  winners: Array<{
    participantId: string;
    participantName: string;
    photoUrl?: string;
    points: number;
  }>;
  updatedAt?: unknown;
}

export interface RankedParticipant {
  id: string;
  name: string;
  photoUrl?: string;
  points: number;
  rank: number;
}

export interface AllShowStates {
  liveControl: LiveControlState;
  karaoke: KaraokeState;
  continueGame: ContinueState;
  danceGame: DanceState;
  quizGame: QuizState;
  mysteryGame: MysteryState;
  pontinhosGame: PontinhosState;
  whoKnowsGame: WhoKnowsState;
  artistGame: ArtistState;
  bombGame: BombState;
  poolGame: PoolState;
  amigoSecretoGame: CeremonialAttractionState;
  momentoCoracaoGame: CeremonialAttractionState;
  grandChampionPublic: GrandChampionPublicState;
}
