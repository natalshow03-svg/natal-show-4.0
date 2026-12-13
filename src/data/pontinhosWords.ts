export interface PontinhosWord {
  word: string;
  clue: string;
}

export const PONTINHOS_WORDS: PontinhosWord[] = [
  ['AMPULHETA', 'Marca a passagem do tempo sem usar ponteiros nem números.'],
  ['LABIRINTO', 'Caminho cheio de desvios criado para confundir quem procura a saída.'],
  ['BÚSSOLA', 'Mesmo sem enxergar o caminho, este objeto ajuda a encontrar uma direção.'],
  ['ECLIPSE', 'Acontece quando um astro encobre total ou parcialmente outro.'],
  ['MIRAGEM', 'Parece estar diante dos olhos, mas pode desaparecer quando nos aproximamos.'],
  ['NOSTALGIA', 'Sentimento que mistura lembrança, saudade e vontade de voltar a um tempo passado.'],
  ['ENIGMA', 'Desafio cuja solução depende de interpretar pistas.'],
  ['PARADOXO', 'Ideia que parece contraditória, mas pode revelar uma lógica inesperada.'],
  ['CRIPTOGRAFIA', 'Técnica que transforma uma mensagem para impedir que qualquer pessoa a compreenda.'],
  ['TERMÔMETRO', 'Não prevê o clima, mas revela uma informação importante sobre ele.'],
  ['PÊNDULO', 'Objeto suspenso que se movimenta repetidamente de um lado para o outro.'],
  ['CATAVENTO', 'Sua posição muda conforme algo invisível se movimenta ao redor.'],
  ['ORIGAMI', 'Arte em que uma folha ganha forma sem precisar ser recortada.'],
  ['AQUARELA', 'Técnica artística em que a água ajuda a espalhar as cores.'],
  ['METÁFORA', 'Figura de linguagem que explica uma ideia por meio de outra.'],
  ['HIPÓTESE', 'Explicação provisória que precisa ser colocada à prova.'],
  ['EQUILÍBRIO', 'Condição em que forças ou partes opostas conseguem se manter estáveis.'],
  ['LABORATÓRIO', 'Lugar onde perguntas são investigadas por meio de testes e experiências.'],
  ['CONSTELAÇÃO', 'Conjunto de estrelas que recebeu um desenho e um nome na observação do céu.'],
  ['GRAVIDADE', 'Força que mantém nossos pés no chão e influencia o movimento dos planetas.'],
  ['OXÍMORO', 'Expressão que aproxima duas ideias aparentemente incompatíveis.'],
  ['SILHUETA', 'Contorno de uma pessoa ou objeto visto sem detalhes internos.'],
  ['ARQUIPÉLAGO', 'Conjunto de terras cercadas de água que pertencem a uma mesma formação.'],
  ['PENÍNSULA', 'Porção de terra quase cercada por água, ligada ao continente por uma faixa.'],
  ['ESTALACTITE', 'Formação mineral que cresce pendurada no teto de uma caverna.'],
  ['ESTALAGMITE', 'Formação mineral que cresce do chão em direção ao teto de uma caverna.'],
  ['FOTOSSÍNTESE', 'Processo pelo qual plantas usam luz para produzir seu próprio alimento.'],
  ['BACTÉRIA', 'Ser microscópico que pode ser útil, neutro ou causar doenças.'],
  ['ANTÍDOTO', 'Substância usada para combater o efeito de um veneno.'],
  ['IMUNIDADE', 'Capacidade do organismo de reconhecer e combater certas ameaças.'],
  ['ECOSSISTEMA', 'Conjunto formado pelos seres vivos e pelo ambiente em que interagem.'],
  ['AQUECIMENTO', 'Processo que eleva a temperatura de algo antes de uma mudança ou atividade.'],
  ['INÉRCIA', 'Tendência de um corpo manter seu estado de repouso ou movimento.'],
  ['REFRAÇÃO', 'Fenômeno que faz a luz mudar de direção ao passar de um meio para outro.'],
  ['SONÂMBULO', 'Pessoa que pode realizar ações enquanto ainda está dormindo.'],
  ['MOSAICO', 'Imagem ou padrão formado pela união de pequenas peças.'],
  ['PERGAMINHO', 'Material antigo usado para registrar textos antes do papel se popularizar.'],
  ['ALGORITMO', 'Sequência organizada de instruções para resolver um problema.'],
  ['AUTÓDROMO', 'Espaço construído para disputas de velocidade com veículos.'],
  ['OBSERVATÓRIO', 'Local equipado para acompanhar fenômenos que acontecem no céu.'],
  ['CALEIDOSCÓPIO', 'Objeto que cria desenhos simétricos a partir de pequenos fragmentos coloridos.'],
  ['TERMOSTATO', 'Dispositivo que liga ou desliga um sistema para manter determinada temperatura.'],
  ['HEMISFÉRIO', 'Cada uma das duas metades em que uma esfera ou o planeta pode ser dividido.'],
  ['ANFÍBIO', 'Animal que passa parte da vida na água e parte em ambiente terrestre.'],
  ['CAMUFLAGEM', 'Estratégia que dificulta perceber algo ao misturá-lo visualmente ao ambiente.'],
  ['PIRÂMIDE', 'Estrutura cuja base pode ter vários lados e cujas faces se encontram em um vértice.'],
  ['SARCASMO', 'Forma de ironia usada para expressar uma crítica ou provocação.'],
  ['RESILIÊNCIA', 'Capacidade de se adaptar e se recuperar depois de uma dificuldade.'],
  ['AMBIGUIDADE', 'Característica de uma frase ou situação que permite mais de uma interpretação.'],
  ['PROTELAR', 'Adiar uma tarefa ou decisão que poderia ser feita agora.'],
].map(([word, clue]) => ({ word, clue }));

export function normalizePontinhos(value: string | undefined | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}
