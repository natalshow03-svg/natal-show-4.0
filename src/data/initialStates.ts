import type {
  AllShowStates,
  ArtistState,
  BombState,
  CeremonialAttractionState,
  ContinueState,
  DanceState,
  GrandChampionPublicState,
  KaraokeState,
  LiveControlState,
  MysteryState,
  PontinhosState,
  PoolState,
  QuizState,
  WhoKnowsState,
} from '../types/natalShow';

export const INITIAL_LIVE_CONTROL: LiveControlState = {
  attraction: 'karaoke',
  view: 'presentation',
};

export const INITIAL_KARAOKE: KaraokeState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  votes5: 0,
  votes1: 0,
  votingOpen: false,
  skipped: false,
  roundComplete: false,
  confirmed: false,
};

export const INITIAL_CONTINUE: ContinueState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  songs: [{ result: '' }, { result: '' }, { result: '' }],
  roundComplete: false,
  confirmed: false,
};

export const INITIAL_MYSTERY: MysteryState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  objects: [{ result: '' }, { result: '' }, { result: '' }],
  confirmed: false,
};

export const INITIAL_DANCE: DanceState = {
  status: 'idle',
  contestants: [],
  drawnIds: [],
  declinedIds: [],
  round: 1,
  endsAt: null,
  confirmed: false,
  noWinner: false,
  winnerId: null,
  winnerName: '',
  winnerIds: [],
  winnerNames: [],
  isTie: false,
};

export const INITIAL_BOMB: BombState = {
  status: 'idle',
  phase: 'idle',
  contestants: [],
  currentIndex: 0,
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  declinedIds: [],
  questions: [],
  questionIndex: 0,
  usedQuestionIds: [],
  participantPoints: {},
  scoredParticipantIds: [],
  totalPoints: 0,
  remainingMs: 90000,
  endsAt: null,
  selectedAnswer: null,
  correctAnswer: null,
  lastAnswerCorrect: null,
  revealUntil: null,
  winnerIds: [],
  winnerNames: [],
  finalRanking: [],
  confirmed: false,
};

export const INITIAL_POOL: PoolState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  attempts: [],
  confirmed: false,
  points: 0,
};

export const INITIAL_PONTINHOS: PontinhosState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  word: '',
  clue: '',
  revealedLetters: [],
  selectedLetters: [],
  wordValue: 10,
  wordRevealed: false,
  participantPoints: {},
  usedWords: [],
  nextParticipantPending: false,
  roundComplete: false,
  lastResult: null,
  confirmed: false,
};

export const INITIAL_WHO_KNOWS: WhoKnowsState = {
  status: 'idle',
  contestants: [],
  drawnIds: [],
  round: 1,
  questionIndex: 0,
  questions: [],
  chooserId: null,
  guesserId: null,
  chooserAnswer: null,
  guesserAnswer: null,
  points: {},
  history: [],
  confirmed: false,
};

export const INITIAL_ARTIST: ArtistState = {
  status: 'idle',
  currentParticipantId: null,
  currentParticipantName: '',
  currentParticipantPhoto: '',
  drawnIds: [],
  contestants: [],
  roundOrder: [],
  round: 0,
  turnIndex: 0,
  image: '',
  revealedSquares: [],
  attemptsLeft: 1,
  points: 10,
  usedArtistIds: [],
  nextParticipantPending: false,
  confirmed: false,
  noWinner: false,
  awardedPoints: 0,
};

export const INITIAL_QUIZ: QuizState = {
  phase: 'idle',
  questionNumber: 0,
  usedQuestionIds: [],
  questionHistory: [],
  results: [],
  answerKey: [],
  confirmed: false,
};

export const INITIAL_CEREMONIAL: CeremonialAttractionState = {
  status: 'idle',
  confirmed: false,
  note: '',
};

export const INITIAL_GRAND_CHAMPION_PUBLIC: GrandChampionPublicState = {
  phase: 'waiting',
  placement: null,
  winners: [],
};

export const INITIAL_ALL_SHOW_STATES: AllShowStates = {
  liveControl: INITIAL_LIVE_CONTROL,
  karaoke: INITIAL_KARAOKE,
  continueGame: INITIAL_CONTINUE,
  danceGame: INITIAL_DANCE,
  quizGame: INITIAL_QUIZ,
  mysteryGame: INITIAL_MYSTERY,
  pontinhosGame: INITIAL_PONTINHOS,
  whoKnowsGame: INITIAL_WHO_KNOWS,
  artistGame: INITIAL_ARTIST,
  bombGame: INITIAL_BOMB,
  poolGame: INITIAL_POOL,
  amigoSecretoGame: INITIAL_CEREMONIAL,
  momentoCoracaoGame: INITIAL_CEREMONIAL,
  grandChampionPublic: INITIAL_GRAND_CHAMPION_PUBLIC,
};
