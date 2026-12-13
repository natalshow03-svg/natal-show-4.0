import type {
  AllShowStates,
  AttractionId,
  Participant,
  RankedParticipant,
  ScoreRecord,
} from '../types/natalShow';

export interface AttractionMeta {
  id: AttractionId;
  order: number;
  orderLabel: string;
  name: string;
  subtitle: string;
  maxPointsNote: string;
  competitive: boolean;
  rules: string[];
  firestoreDocId: string;
}

export const ATTRACTIONS: AttractionMeta[] = [
  {
    id: 'karaoke',
    order: 1,
    orderLabel: '01',
    name: 'Karaokê Show',
    subtitle: 'O palco é da família. A torcida decide a pontuação!',
    maxPointsNote: 'Placas de 5 pts e 1 pt',
    competitive: true,
    firestoreDocId: 'karaoke',
    rules: [
      'O sistema sorteia um participante sem repetição, que escolhe uma música e se apresenta.',
      'Após a apresentação, a plateia pode votar levantando uma única placa: 5 pontos ou 1 ponto. A votação é opcional.',
      'O participante que está cantando não pode votar em si mesmo.',
      'O administrador conta as placas, registra os votos e confirma a pontuação no ranking.',
    ],
  },
  {
    id: 'continue',
    order: 2,
    orderLabel: '02',
    name: 'Continue Cantando',
    subtitle: 'A memória musical será colocada à prova.',
    maxPointsNote: '3 músicas · até 9 pts',
    competitive: true,
    firestoreDocId: 'continue-cantando',
    rules: [
      'Cada participante sorteado enfrenta três músicas escolhidas e tocadas pelo administrador.',
      'Cada acerto vale 3 pontos e cada erro vale 0 ponto.',
      'Pontuação máxima por participante: 9 pontos.',
    ],
  },
  {
    id: 'dance',
    order: 3,
    orderLabel: '03',
    name: 'Dança Congelante',
    subtitle: 'A música para. Quem se mexer será eliminado.',
    maxPointsNote: '5 pts por vencedor',
    competitive: true,
    firestoreDocId: 'danca-congelante',
    rules: [
      'Quatro participantes são sorteados e precisam confirmar a participação antes do início da música.',
      'Se alguém recusar, somente a vaga liberada é sorteada novamente entre participantes inéditos.',
      'Quem se mexer quando a música parar é eliminado. Vencedor(es) restante(s) recebem 5 pontos cada, com empate permitido e sem desempate adicional.',
    ],
  },
  {
    id: 'quiz',
    order: 4,
    orderLabel: '04',
    name: 'Quiz de Conhecimentos',
    subtitle: 'Trinta perguntas de conhecimentos gerais para testar a família.',
    maxPointsNote: '30 perguntas · 5 pts por acerto',
    competitive: true,
    firestoreDocId: 'quiz',
    rules: [
      'Serão utilizadas todas as 30 perguntas cadastradas, com quatro alternativas por pergunta.',
      'Cada pergunta tem 10 segundos no cronômetro ativado pelo administrador. Cada acerto vale 5 pontos; respostas erradas ou não enviadas valem 0.',
      'Não há revelação de respostas nem placares parciais durante as rodadas. Somente após a última pergunta são exibidos o gabarito completo e a pontuação total de cada participante.',
    ],
  },
  {
    id: 'mystery',
    order: 5,
    orderLabel: '05',
    name: 'Caixa Misteriosa',
    subtitle: 'Descubra o que está escondido pelo tato.',
    maxPointsNote: '3 objetos · até 15 pts',
    competitive: true,
    firestoreDocId: 'caixa-misteriosa',
    rules: [
      'O administrador apresenta três objetos ocultos, um de cada vez.',
      'Cada objeto identificado corretamente vale 5 pontos; erro vale 0.',
      'Pontuação máxima por participante: 15 pontos, sem repetição automática de sorteio.',
    ],
  },
  {
    id: 'pontinhos',
    order: 6,
    orderLabel: '06',
    name: 'Jogo dos Pontinhos',
    subtitle: 'Descubra a palavra escolhendo as letras.',
    maxPointsNote: 'Letras +2 pts · palavra 10 a 5 pts',
    competitive: true,
    firestoreDocId: 'jogo-dos-pontinhos',
    rules: [
      'A palavra começa valendo 10 pontos. Cada letra correta vale 2 pontos para o participante e reduz o valor da palavra em 1 ponto, até o mínimo de 5.',
      'Se errar a letra, perde a vez e a mesma palavra continua para o próximo participante.',
      'Se tentar acertar a palavra inteira e errar, perde todos os pontos acumulados nesta prova. Ao acertar ou revelar a palavra, soma os pontos das letras com o valor restante da palavra.',
    ],
  },
  {
    id: 'who-knows',
    order: 7,
    orderLabel: '07',
    name: 'Quem Conhece Quem?',
    subtitle: 'Será que um conhece bem o outro?',
    maxPointsNote: '6 perguntas · 3 pts por combinação',
    competitive: true,
    firestoreDocId: 'quem-conhece-quem',
    rules: [
      'Dois participantes disputam seis perguntas sobre rotina e preferências.',
      'A pessoa escolhida responde primeiro sobre si mesma; o adversário tenta combinar a mesma alternativa.',
      'Se acertar, quem respondeu sobre si ganha 3 pontos. A cada pergunta os papéis se invertem.',
    ],
  },
  {
    id: 'artist',
    order: 8,
    orderLabel: '08',
    name: 'Artista Misterioso',
    subtitle: 'Descubra o artista escondido na imagem.',
    maxPointsNote: 'Grade 6×6 · 10 até 3 pts',
    competitive: true,
    firestoreDocId: 'artista-misterioso',
    rules: [
      'A imagem é dividida em 36 quadrados (A1 a F6) e todos disputam a mesma imagem em três rodadas, com ordem aleatória na 1ª e invertida nas rodadas seguintes.',
      'Ao final da 1ª e da 2ª rodada sem acerto, dois quadrados são revelados automaticamente.',
      'A imagem começa valendo 10 pontos e cada quadrado revelado reduz 1 ponto até o mínimo de 3. Quem acertar primeiro ganha os pontos restantes.',
    ],
  },
  {
    id: 'bomb',
    order: 9,
    orderLabel: '09',
    name: 'Bomba Relógio de Natal',
    subtitle: 'A tensão aumenta a cada rodada.',
    maxPointsNote: '1min30s · 5 pts por acerto',
    competitive: true,
    firestoreDocId: 'bomba-relogio-natal',
    rules: [
      'Cada participante disputa individualmente um desafio de 1 minuto e 30 segundos, podendo aceitar ou pular sua participação antes de começar.',
      'Cada acerto vale 5 pontos e cada erro vale 0. Após cada resposta, a alternativa correta é exibida por 3 segundos com o cronômetro pausado.',
      'Ao final de todas as participações, o ranking da prova ordena todos os participantes sem desempate adicional.',
    ],
  },
  {
    id: 'pool',
    order: 10,
    orderLabel: '10',
    name: 'Sinuca',
    subtitle: 'Cinco tentativas para somar pontos.',
    maxPointsNote: '5 tacadas · até 15 pts',
    competitive: true,
    firestoreDocId: 'sinuca',
    rules: [
      'Cada participante realiza exatamente cinco tentativas na mesa.',
      'Cada bola encaçapada corretamente vale 3 pontos; erro vale 0.',
      'A confirmação exige as cinco tentativas preenchidas. Pontuação máxima: 15 pontos.',
    ],
  },
  {
    id: 'amigo-secreto',
    order: 11,
    orderLabel: '11',
    name: 'Amigo Secreto',
    subtitle: 'Um momento de surpresa e confraternização.',
    maxPointsNote: 'Confraternização · sem pontos',
    competitive: false,
    firestoreDocId: 'amigo-secreto',
    rules: [
      'Momento especial de confraternização e troca de presentes em família.',
      'Esta atração não gera sorteio no sistema, não vale pontos e não altera o ranking geral.',
    ],
  },
  {
    id: 'momento-coracao',
    order: 12,
    orderLabel: '12',
    name: 'Momento do Coração',
    subtitle: 'Um momento especial em família.',
    maxPointsNote: 'Homenagem · sem pontos',
    competitive: false,
    firestoreDocId: 'momento-coracao',
    rules: [
      'Quadro especial de caráter emocional e familiar reunindo todos os convidados.',
      'Esta atração não gera sorteio, não vale pontos e não altera o ranking geral.',
    ],
  },
  {
    id: 'grande-campeao',
    order: 13,
    orderLabel: '13',
    name: 'Grande Campeão',
    subtitle: 'A grande decisão do Natal Show.',
    maxPointsNote: 'Pódio oficial · soma dos pontos',
    competitive: false,
    firestoreDocId: 'grande-campeao-public',
    rules: [
      'A classificação é definida exclusivamente pela soma dos pontos confirmados no ranking geral.',
      'Participantes empatados permanecem na mesma colocação e são revelados juntos. Não há desempate.',
      'A revelação do 3º lugar, 2º lugar e Grande Campeão segue os discursos e comandos do administrador.',
    ],
  },
];

export const ATTRACTION_MAP: Record<AttractionId, AttractionMeta> = Object.fromEntries(
  ATTRACTIONS.map((item) => [item.id, item])
) as Record<AttractionId, AttractionMeta>;

export function getAttractionMeta(id: string | null | undefined): AttractionMeta | undefined {
  if (!id || id === 'none') return undefined;
  return ATTRACTION_MAP[id as AttractionId];
}

export function getNextAttraction(id: string | null | undefined): AttractionMeta | undefined {
  const idx = ATTRACTIONS.findIndex((item) => item.id === id);
  if (idx < 0 || idx >= ATTRACTIONS.length - 1) return undefined;
  return ATTRACTIONS[idx + 1];
}

const SCORE_LABEL_ALIASES: Record<string, string> = {
  karaoke: 'Karaokê Show',
  continue: 'Continue Cantando',
  'continue-cantando': 'Continue Cantando',
  dance: 'Dança Congelante',
  'danca-congelante': 'Dança Congelante',
  quiz: 'Quiz de Conhecimentos',
  mystery: 'Caixa Misteriosa',
  'caixa-misteriosa': 'Caixa Misteriosa',
  pontinhos: 'Jogo dos Pontinhos',
  'jogo-dos-pontinhos': 'Jogo dos Pontinhos',
  'who-knows': 'Quem Conhece Quem?',
  'quem-conhece-quem': 'Quem Conhece Quem?',
  artist: 'Artista Misterioso',
  'artista-misterioso': 'Artista Misterioso',
  bomb: 'Bomba Relógio de Natal',
  'bomba-relogio-natal': 'Bomba Relógio de Natal',
  pool: 'Sinuca',
  sinuca: 'Sinuca',
  'grand-champion-simulation': 'Simulação (Teste)',
};

export function getScoreAttractionLabel(attraction: string | undefined): string {
  if (!attraction) return 'Atração';
  return SCORE_LABEL_ALIASES[attraction] || getAttractionMeta(attraction)?.name || attraction;
}

export function normalizeNameKey(value: string | undefined | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

export function isPresenterParticipant(person: Partial<Participant> | null | undefined): boolean {
  if (!person) return false;
  if (person.isPresenter === true) return true;
  return normalizeNameKey(person.name) === 'MARCOSTRINDADE';
}

export interface AttractionCompletionStatus {
  completed: boolean;
  inProgress: boolean;
  statusLabel: string;
  reason: string;
}

export function evaluateAttractionCompletion(
  id: string,
  states: AllShowStates,
  drawParticipants: Participant[]
): AttractionCompletionStatus {
  const totalEligible = drawParticipants.length;

  switch (id as AttractionId) {
    case 'karaoke': {
      const g = states.karaoke;
      if (g.roundComplete) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Todos os participantes já cantaram.' };
      }
      if (g.status === 'active' && !g.confirmed) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `${g.currentParticipantName || 'Participante'} ainda não teve a pontuação confirmada.` };
      }
      const remaining = totalEligible - (g.drawnIds?.length || 0);
      if (g.drawnIds?.length > 0 && remaining > 0) {
        return { completed: false, inProgress: true, statusLabel: 'Parcial', reason: `Ainda faltam ${remaining} participante(s) no Karaokê.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'O Karaokê ainda não foi concluído por todos os participantes.' };
    }

    case 'continue': {
      const g = states.continueGame;
      if (g.roundComplete) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Todos os participantes já participaram.' };
      }
      if (g.status === 'active' && !g.confirmed) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `${g.currentParticipantName || 'Participante'} ainda está com as três músicas em aberto.` };
      }
      const remaining = totalEligible - (g.drawnIds?.length || 0);
      if (g.drawnIds?.length > 0 && remaining > 0) {
        return { completed: false, inProgress: true, statusLabel: 'Parcial', reason: `Ainda faltam ${remaining} participante(s) no Continue Cantando.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Continue Cantando ainda não foi concluído.' };
    }

    case 'dance': {
      const g = states.danceGame;
      if (g.status === 'selection' || (g.status === 'active' && !g.confirmed)) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'A rodada da Dança Congelante está em andamento e ainda não foi confirmada.' };
      }
      if (g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Rodada da Dança Congelante confirmada.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Nenhuma rodada da Dança Congelante foi concluída.' };
    }

    case 'quiz': {
      const g = states.quizGame;
      if (g.phase === 'finished') {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Quiz finalizado com apuração e gabarito.' };
      }
      if (g.phase !== 'idle') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `Quiz na pergunta ${g.questionNumber || 0} de 30 sem apuração final.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'O Quiz de Conhecimentos ainda não foi finalizado.' };
    }

    case 'mystery': {
      const g = states.mysteryGame;
      if (g.status === 'active' && !g.confirmed) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `A rodada de ${g.currentParticipantName || 'participante'} na Caixa Misteriosa ainda não foi confirmada.` };
      }
      const allDrawn = totalEligible > 0 && drawParticipants.every((p) => (g.drawnIds || []).includes(p.id));
      if (allDrawn && g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Todos os participantes completaram a Caixa Misteriosa.' };
      }
      if ((g.drawnIds?.length || 0) > 0) {
        return { completed: false, inProgress: true, statusLabel: 'Parcial', reason: `${g.drawnIds.length} de ${totalEligible} participantes já passaram pela Caixa Misteriosa.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Caixa Misteriosa ainda não foi concluída.' };
    }

    case 'pontinhos': {
      const g = states.pontinhosGame;
      if (g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Jogo dos Pontinhos encerrado e confirmado.' };
      }
      if (g.status === 'active') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'Jogo dos Pontinhos está ativo e aguarda encerramento final.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Jogo dos Pontinhos ainda não foi concluído.' };
    }

    case 'who-knows': {
      const g = states.whoKnowsGame;
      if (g.status === 'active' || g.status === 'final') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'O duelo de Quem Conhece Quem ainda não foi confirmado.' };
      }
      const allDrawn = totalEligible > 0 && drawParticipants.every((p) => (g.drawnIds || []).includes(p.id));
      if (allDrawn && g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Todos participaram de Quem Conhece Quem.' };
      }
      if ((g.drawnIds?.length || 0) > 0) {
        return { completed: false, inProgress: true, statusLabel: 'Parcial', reason: `Duelo anterior concluído; nem todos os participantes jogaram ainda.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Quem Conhece Quem ainda não foi concluído.' };
    }

    case 'artist': {
      const g = states.artistGame;
      if (g.status === 'active') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `Artista Misterioso está na rodada ${g.round} de 3.` };
      }
      if (g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Rodada do Artista Misterioso concluída.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Artista Misterioso ainda não foi concluído.' };
    }

    case 'bomb': {
      const g = states.bombGame;
      if (g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Bomba Relógio concluída por toda a fila.' };
      }
      if (['ready', 'active', 'revealing'].includes(g.status)) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `Bomba Relógio em andamento com ${g.currentParticipantName || 'participante'}.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Bomba Relógio ainda não foi concluída.' };
    }

    case 'pool': {
      const g = states.poolGame;
      if (g.status === 'active' && !g.confirmed) {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: `Sinuca em andamento com ${g.currentParticipantName || 'participante'}.` };
      }
      const allDrawn = totalEligible > 0 && drawParticipants.every((p) => (g.drawnIds || []).includes(p.id));
      if (allDrawn && g.status === 'completed' && g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Todos os participantes completaram a Sinuca.' };
      }
      if ((g.drawnIds?.length || 0) > 0) {
        return { completed: false, inProgress: true, statusLabel: 'Parcial', reason: `${g.drawnIds.length} de ${totalEligible} participantes jogaram a Sinuca.` };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Sinuca ainda não foi concluída.' };
    }

    case 'amigo-secreto': {
      const g = states.amigoSecretoGame;
      if (g.status === 'completed' || g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Amigo Secreto marcado como concluído.' };
      }
      if (g.status === 'active') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'Amigo Secreto está em exibição e aguarda marcação de conclusão.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Amigo Secreto ainda não foi marcado como concluído.' };
    }

    case 'momento-coracao': {
      const g = states.momentoCoracaoGame;
      if (g.status === 'completed' || g.confirmed) {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Momento do Coração marcado como concluído.' };
      }
      if (g.status === 'active') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'Momento do Coração está em exibição e aguarda marcação de conclusão.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Momento do Coração ainda não foi marcado como concluído.' };
    }

    case 'grande-campeao': {
      const g = states.grandChampionPublic;
      if (g.phase === 'finished') {
        return { completed: true, inProgress: false, statusLabel: 'Concluída', reason: 'Cerimônia do Grande Campeão finalizada.' };
      }
      if (g.phase === 'suspense' || g.phase === 'revealed') {
        return { completed: false, inProgress: true, statusLabel: 'Em andamento', reason: 'Cerimônia do Grande Campeão em andamento.' };
      }
      return { completed: false, inProgress: false, statusLabel: 'Não iniciada', reason: 'Cerimônia do Grande Campeão ainda não começou.' };
    }

    default:
      return { completed: true, inProgress: false, statusLabel: 'Pausa', reason: '' };
  }
}

export function computeGlobalRanking(
  participants: Participant[],
  scores: ScoreRecord[]
): RankedParticipant[] {
  const competitiveParticipants = participants.filter(
    (p) => p.active !== false && !isPresenterParticipant(p)
  );

  const totals = new Map<string, { id: string; name: string; photoUrl?: string; points: number }>();

  for (const person of competitiveParticipants) {
    totals.set(person.id, {
      id: person.id,
      name: person.name,
      photoUrl: person.photoUrl,
      points: 0,
    });
  }

  for (const score of scores) {
    if (score.confirmed !== true) continue;
    if (normalizeNameKey(score.participantName) === 'MARCOSTRINDADE') continue;

    const existing = totals.get(score.participantId);
    const pts = Number(score.points || 0);
    if (existing) {
      existing.points += pts;
    } else {
      // Preserve confirmed points even if participant was later deactivated/removed from active list
      totals.set(score.participantId, {
        id: score.participantId,
        name: score.participantName || 'Participante',
        points: pts,
      });
    }
  }

  const sorted = Array.from(totals.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  // Preserve ties with competition ranking (1, 2, 2, 4...)
  let currentRank = 0;
  let previousPoints: number | null = null;
  return sorted.map((entry, idx) => {
    if (previousPoints === null || entry.points !== previousPoints) {
      currentRank = idx + 1;
      previousPoints = entry.points;
    }
    return {
      ...entry,
      rank: currentRank,
    };
  });
}

export function groupRankingTiers(ranking: RankedParticipant[]) {
  const groups: Array<{ rank: number; points: number; members: RankedParticipant[] }> = [];
  for (const entry of ranking) {
    const last = groups[groups.length - 1];
    if (last && last.points === entry.points) {
      last.members.push(entry);
    } else {
      groups.push({ rank: entry.rank, points: entry.points, members: [entry] });
    }
  }
  return groups;
}
