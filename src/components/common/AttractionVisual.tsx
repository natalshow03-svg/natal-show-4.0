import React from 'react';
import {
  Gift,
  Heart,
  HelpCircle,
  Mic,
  Music,
  Package,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Type,
  Users,
  Eye,
} from 'lucide-react';
import waitingBanner from '../../assets/images/natal_waiting_screen_1797193536198.jpg';
import karaokeBanner from '../../assets/images/karaoke_show_banner_1797193537409.jpg';
import quizBanner from '../../assets/images/quiz_show_banner_1797193537094.jpg';
import pontinhosBanner from '../../assets/images/pontinhos_banner_1797193535188.jpg';
import amigoSecretoBanner from '../../assets/images/amigo_secreto_banner_1797193537337.jpg';
import grandeCampeaoBanner from '../../assets/images/grande_campeao_banner_1797193538886.jpg';
import { getAttractionMeta } from '../../config/attractions';
import type { LiveAttractionId } from '../../types/natalShow';

export const WAITING_SCREEN_IMAGE = waitingBanner;

const GENERATED_BANNERS: Partial<Record<LiveAttractionId, string>> = {
  karaoke: karaokeBanner,
  quiz: quizBanner,
  pontinhos: pontinhosBanner,
  'amigo-secreto': amigoSecretoBanner,
  'grande-campeao': grandeCampeaoBanner,
};

function AttractionIcon({ id }: { id: LiveAttractionId }) {
  const props = { className: 'w-14 h-14 text-[#f0d58b]' };
  switch (id) {
    case 'karaoke':
      return <Mic {...props} />;
    case 'continue':
      return <Music {...props} />;
    case 'dance':
      return <Sparkles {...props} />;
    case 'quiz':
      return <HelpCircle {...props} />;
    case 'mystery':
      return <Package {...props} />;
    case 'pontinhos':
      return <Type {...props} />;
    case 'who-knows':
      return <Users {...props} />;
    case 'artist':
      return <Eye {...props} />;
    case 'bomb':
      return <Timer {...props} />;
    case 'pool':
      return <Target {...props} />;
    case 'amigo-secreto':
      return <Gift {...props} />;
    case 'momento-coracao':
      return <Heart {...props} />;
    case 'grande-campeao':
      return <Trophy {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

interface AttractionVisualProps {
  attractionId: LiveAttractionId;
  compact?: boolean;
}

export const AttractionVisual: React.FC<AttractionVisualProps> = ({
  attractionId,
  compact = false,
}) => {
  const meta = getAttractionMeta(attractionId);
  const banner = GENERATED_BANNERS[attractionId];

  if (banner) {
    return (
      <div className="relative w-full overflow-hidden rounded-2xl border border-[#d8b45a]/45 bg-[#061814] shadow-2xl">
        <img
          src={banner}
          alt={meta ? `Apresentação: ${meta.name}` : 'Natal Show 2026'}
          className={`w-full object-cover ${compact ? 'h-56 md:h-72' : 'max-h-[70vh] aspect-video'}`}
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#051613] via-[#051613]/80 to-transparent px-6 pb-6 pt-16 text-left">
          {meta && (
            <p className="text-xs uppercase tracking-[0.26em] text-[#f0d58b] font-bold mb-1">
              Atração {meta.orderLabel} · {meta.maxPointsNote}
            </p>
          )}
          <h2 className="font-display text-3xl md:text-5xl font-bold text-[#f7f2e6] leading-tight">
            {meta?.name || 'Natal Show 2026'}
          </h2>
          {meta?.subtitle && (
            <p className="text-sm md:text-lg text-[#d7dfd9] mt-1.5 max-w-2xl">
              {meta.subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full rounded-2xl border border-[#d8b45a]/45 overflow-hidden bg-gradient-to-br from-[#0e322a] via-[#071b16] to-[#1a130c] flex flex-col items-center justify-center text-center px-8 ${
        compact ? 'py-12' : 'py-16 md:py-24'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-xl border border-[#d8b45a]/20"
      />
      <div className="w-24 h-24 rounded-full border border-[#d8b45a]/40 bg-[#051613]/80 flex items-center justify-center mb-6">
        <AttractionIcon id={attractionId} />
      </div>
      {meta && (
        <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-[#d8b45a] font-bold mb-2">
          Atração {meta.orderLabel} · Natal Show 2026
        </p>
      )}
      <h2 className="font-display text-4xl md:text-6xl font-bold text-[#f7f2e6] max-w-3xl leading-tight">
        {meta?.name || 'Transmissão em pausa'}
      </h2>
      {meta?.subtitle && (
        <p className="text-base md:text-xl text-[#c8d4ce] mt-4 max-w-2xl leading-relaxed">
          {meta.subtitle}
        </p>
      )}
      {meta && (
        <p className="mt-6 text-xs md:text-sm uppercase tracking-[0.22em] text-[#f0d58b] font-semibold">
          {meta.maxPointsNote}
        </p>
      )}
    </div>
  );
};
