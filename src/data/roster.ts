export interface PresetRosterMember {
  key: string;
  name: string;
  isPresenter: boolean;
}

export const PRESET_ROSTER: PresetRosterMember[] = [
  { key: 'LUCAS', name: 'Lucas', isPresenter: false },
  { key: 'BRUNA', name: 'Bruna', isPresenter: false },
  { key: 'ALESSANDRA', name: 'Alessandra', isPresenter: false },
  { key: 'MARIA', name: 'Maria', isPresenter: false },
  { key: 'ARIANE', name: 'Ariane', isPresenter: false },
  { key: 'ANDRE', name: 'André', isPresenter: false },
  { key: 'COSME', name: 'Cosme', isPresenter: false },
  { key: 'BEATRIZ', name: 'Beatriz', isPresenter: false },
  { key: 'NEIVA', name: 'Neiva', isPresenter: false },
  { key: 'JEFERSON', name: 'Jeferson', isPresenter: false },
  { key: 'RENAN', name: 'Renan', isPresenter: false },
  { key: 'FRANCIELLE', name: 'Francielle', isPresenter: false },
  { key: 'MARCOSTRINDADE', name: 'Marcos Trindade', isPresenter: true },
  { key: 'JHONATAN', name: 'Jhonatan', isPresenter: false },
];

export const DEFAULT_GRAND_CHAMPION_SPEECHES = [
  'Hoje é uma noite especial. Reunimos nossa família para celebrar, brincar, compartilhar histórias e criar lembranças que ficarão conosco. Mais importante do que vencer é participar, sorrir e viver este momento juntos. Chegou a hora de reconhecer quem conquistou seu lugar no pódio do Natal Show 2026.',
  'Chegamos ao momento de revelar o terceiro lugar. Foi uma caminhada de alegria, participação e dedicação. Cada ponto conquistado fez parte dessa história. Com muito carinho e uma salva de palmas, vamos conhecer quem ocupa o terceiro lugar do Natal Show 2026.',
  'Agora é hora de conhecer o segundo lugar. Uma trajetória marcada por participação, entusiasmo e muitos momentos especiais. A disputa foi construída prova após prova, e esta colocação merece todo o reconhecimento. Vamos receber com uma grande salva de palmas quem conquistou o segundo lugar!',
  'Chegou o grande momento da nossa noite. Depois de tantas provas, emoções e lembranças, vamos conhecer quem alcançou a maior pontuação no ranking geral do Natal Show 2026. Esta conquista representa uma noite inteira de participação e alegria. Senhoras e senhores, chegou a hora de revelar o Grande Campeão!',
];

export function shuffleList<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
