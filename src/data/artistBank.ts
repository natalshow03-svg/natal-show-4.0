import type { ArtistBankItem } from '../types/natalShow';

interface ArtistVisualMeta {
  id: string;
  name: string;
  category: string;
  credit: string;
  license: string;
  source: string;
  licenseUrl: string;
  accentA: string;
  accentB: string;
  motif: 'mic' | 'guitar' | 'crown' | 'film' | 'stage';
  clueHint: string;
}

function buildArtisticCardDataUrl(meta: ArtistVisualMeta): string {
  const initials = meta.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const motifShape =
    meta.motif === 'mic'
      ? '<circle cx="300" cy="210" r="34" fill="#f7e8ba" opacity="0.92"/><rect x="288" y="246" width="24" height="72" rx="10" fill="#d8b45a"/><path d="M250 225c0 35 22 60 50 60s50-25 50-60" stroke="#f0d58b" stroke-width="8" fill="none" stroke-linecap="round"/>'
      : meta.motif === 'guitar'
        ? '<path d="M265 180h70l-16 140h-38z" fill="#d8b45a" opacity="0.9"/><circle cx="300" cy="275" r="46" fill="#0d2b23" stroke="#f7e8ba" stroke-width="8"/><circle cx="300" cy="275" r="14" fill="#f0d58b"/>'
        : meta.motif === 'crown'
          ? '<path d="M225 270l24-82 51 44 51-44 24 82z" fill="#f0d58b" stroke="#0d2b23" stroke-width="5"/><rect x="225" y="280" width="150" height="22" rx="6" fill="#d8b45a"/>'
          : meta.motif === 'film'
            ? '<rect x="220" y="190" width="160" height="120" rx="16" fill="#0d2b23" stroke="#f0d58b" stroke-width="8"/><polygon points="282,222 282,278 332,250" fill="#f7e8ba"/>'
            : '<polygon points="300,175 325,232 388,238 340,278 355,338 300,304 245,338 260,278 212,238 275,232" fill="#f0d58b" opacity="0.95"/>';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
    <defs>
      <radialGradient id="g" cx="50%" cy="35%" r="75%">
        <stop offset="0%" stop-color="${meta.accentA}"/>
        <stop offset="100%" stop-color="${meta.accentB}"/>
      </radialGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f7e8ba"/>
        <stop offset="100%" stop-color="#a88032"/>
      </linearGradient>
    </defs>
    <rect width="600" height="600" fill="url(#g)"/>
    <circle cx="300" cy="260" r="190" fill="none" stroke="url(#rim)" stroke-width="4" stroke-dasharray="10 8" opacity="0.55"/>
    <circle cx="300" cy="260" r="145" fill="rgba(5,22,19,0.52)" stroke="#d8b45a" stroke-width="4"/>
    ${motifShape}
    <text x="300" y="455" text-anchor="middle" font-family="Georgia, serif" font-size="68" font-weight="700" fill="#f7f2e6" letter-spacing="8">${initials}</text>
    <text x="300" y="505" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#f0d58b" letter-spacing="3">${meta.clueHint.toUpperCase()}</text>
    <text x="300" y="545" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#d3ddd9" opacity="0.9">${meta.category}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const RAW_ARTISTS: ArtistVisualMeta[] = [
  { id: 'a01', name: 'Adele', category: 'Cantora internacional · geração atual', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#3b1d2e', accentB: '#0c121c', motif: 'mic', clueHint: 'Voz de Hello e Rolling in the Deep' },
  { id: 'a02', name: 'Roberto Carlos', category: 'Cantor brasileiro · jovem guarda', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#133759', accentB: '#061522', motif: 'crown', clueHint: 'O Rei da Música Brasileira' },
  { id: 'a03', name: 'Robert Guillaume', category: 'Ator internacional · cinema e televisão', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#4a3217', accentB: '#120d08', motif: 'film', clueHint: 'Voz clássica de Rafiki em O Rei Leão' },
  { id: 'a04', name: 'Xuxa', category: 'Apresentadora e cantora brasileira', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/br/', accentA: '#6c2b4f', accentB: '#181023', motif: 'crown', clueHint: 'Rainha dos Baixinhos' },
  { id: 'a05', name: 'Ivete Sangalo', category: 'Cantora brasileira · axé', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#6e3418', accentB: '#190e0a', motif: 'stage', clueHint: 'Energia da Bahia e Poeira' },
  { id: 'a06', name: 'Sandy', category: 'Cantora brasileira · pop', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#4d2b4c', accentB: '#140c18', motif: 'mic', clueHint: 'Irmã do Júnior · Turu Turu' },
  { id: 'a07', name: 'Zezé Di Camargo', category: 'Cantor sertanejo brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#553214', accentB: '#160d07', motif: 'guitar', clueHint: 'É o Amor · Dois Filhos de Francisco' },
  { id: 'a08', name: 'Rita Lee', category: 'Cantora brasileira · rock', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#7a202f', accentB: '#190810', motif: 'guitar', clueHint: 'Rainha do Rock Brasileiro' },
  { id: 'a09', name: 'Madonna', category: 'Cantora internacional · pop', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#5c1f45', accentB: '#170a1c', motif: 'crown', clueHint: 'Rainha do Pop · Like a Prayer' },
  { id: 'a10', name: 'Freddie Mercury', category: 'Cantor internacional · Queen', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#6b4714', accentB: '#181007', motif: 'mic', clueHint: 'Vocalista do Queen · Bohemian Rhapsody' },
  { id: 'a11', name: 'Beyoncé', category: 'Cantora internacional · pop e R&B', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#6d5016', accentB: '#171108', motif: 'crown', clueHint: 'Queen B · Halo e Single Ladies' },
  { id: 'a12', name: 'Elvis Presley', category: 'Cantor internacional · rock', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#20385c', accentB: '#08101c', motif: 'guitar', clueHint: 'O Rei do Rock' },
  { id: 'a13', name: 'Taylor Swift', category: 'Cantora internacional · geração atual', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#433564', accentB: '#110d1f', motif: 'guitar', clueHint: 'The Eras Tour · Shake It Off' },
  { id: 'a14', name: 'Shakira', category: 'Cantora internacional · pop latino', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#6c3919', accentB: '#1a0e07', motif: 'stage', clueHint: 'Estrela colombiana · Waka Waka' },
  { id: 'a15', name: 'Arnold Schwarzenegger', category: 'Ator internacional · ação', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#303b47', accentB: '#0b0e12', motif: 'film', clueHint: 'O Exterminador do Futuro' },
  { id: 'a16', name: 'Leonardo DiCaprio', category: 'Ator internacional · cinema', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#17404f', accentB: '#071419', motif: 'film', clueHint: 'Jack em Titanic · O Regresso' },
  { id: 'a17', name: 'Rowan Atkinson', category: 'Ator internacional · comédia', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#3e4a22', accentB: '#111509', motif: 'film', clueHint: 'Eterno Mr. Bean' },
  { id: 'a18', name: 'Silvio Santos', category: 'Apresentador brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', accentA: '#1a4939', accentB: '#061510', motif: 'mic', clueHint: 'Quem quer dinheiro? · SBT' },
  { id: 'a19', name: 'Hebe Camargo', category: 'Apresentadora brasileira', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', accentA: '#5f2542', accentB: '#160911', motif: 'crown', clueHint: 'Gracinha! · Rainha da TV Brasileira' },
  { id: 'a20', name: 'Jô Soares', category: 'Apresentador e humorista brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', accentA: '#233b59', accentB: '#0a111c', motif: 'stage', clueHint: 'Beijo do Gordo!' },
  { id: 'a21', name: 'Faustão', category: 'Apresentador brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#1d454e', accentB: '#091519', motif: 'stage', clueHint: 'Ô loco, meu! · Domingão' },
  { id: 'a22', name: 'Fernanda Montenegro', category: 'Atriz brasileira', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/br/', accentA: '#5c2b29', accentB: '#170a09', motif: 'film', clueHint: 'Central do Brasil · Grande dama do teatro' },
  { id: 'a23', name: 'Tom Hanks', category: 'Ator internacional · cinema', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#294356', accentB: '#0b1218', motif: 'film', clueHint: 'Forrest Gump · O Náufrago' },
  { id: 'a24', name: 'Chico Buarque', category: 'Cantor e compositor brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', accentA: '#234b3c', accentB: '#081711', motif: 'guitar', clueHint: 'Construção · A Banda' },
  { id: 'a25', name: 'Marisa Monte', category: 'Cantora brasileira · MPB', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', accentA: '#2f3e66', accentB: '#0d1221', motif: 'mic', clueHint: 'Ainda Bem · Tribalistas' },
  { id: 'a26', name: 'Seu Jorge', category: 'Cantor e ator brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', accentA: '#54351c', accentB: '#170e07', motif: 'guitar', clueHint: 'Burguesinha · Amiga da Minha Mulher' },
  { id: 'a27', name: 'Gal Costa', category: 'Cantora brasileira · MPB', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#672839', accentB: '#18090e', motif: 'mic', clueHint: 'Baby · Tropicalismo' },
  { id: 'a28', name: 'Elza Soares', category: 'Cantora brasileira · samba', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#4e2747', accentB: '#140a12', motif: 'crown', clueHint: 'A Mulher do Fim do Mundo' },
  { id: 'a29', name: 'Caetano Veloso', category: 'Cantor e compositor brasileiro', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', accentA: '#244b48', accentB: '#091615', motif: 'guitar', clueHint: 'Sozinho · Alegria, Alegria' },
  { id: 'a30', name: 'Meryl Streep', category: 'Atriz internacional · cinema', credit: 'Acervo Natal Show', license: 'Uso editorial local', source: 'Natal Show 2026', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/', accentA: '#4a3159', accentB: '#130c18', motif: 'film', clueHint: 'O Diabo Veste Prada · Mamma Mia!' },
];

export const DEFAULT_ARTIST_BANK: ArtistBankItem[] = RAW_ARTISTS.map((item) => ({
  id: item.id,
  name: item.name,
  category: item.category,
  image: buildArtisticCardDataUrl(item),
  credit: item.credit,
  license: item.license,
  source: item.source,
  licenseUrl: item.licenseUrl,
}));
