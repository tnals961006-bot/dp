import type { GameId } from '../../games/types';

interface GameEmblemProps {
  gameId: GameId;
  className?: string;
}

export function GameEmblem({ gameId, className = 'h-10 w-10' }: GameEmblemProps) {
  switch (gameId) {
    case 'gradation':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="8" width="6" height="24" fill="#D4AF37" fillOpacity="0.25" stroke="#D4AF37" strokeWidth="1.2" />
          <rect x="13" y="8" width="6" height="24" fill="#D4AF37" fillOpacity="0.55" stroke="#D4AF37" strokeWidth="1.2" />
          <rect x="22" y="8" width="6" height="24" fill="#38BDF8" fillOpacity="0.55" stroke="#38BDF8" strokeWidth="1.2" />
          <rect x="31" y="8" width="5" height="24" fill="#38BDF8" fillOpacity="0.9" stroke="#38BDF8" strokeWidth="1.2" />
        </svg>
      );
    case 'hit-stay':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="7" width="16" height="22" rx="1.5" fill="#161922" stroke="#D4AF37" strokeWidth="1.5" />
          <rect x="18" y="11" width="16" height="22" rx="1.5" fill="#0B0D12" stroke="#38BDF8" strokeWidth="1.5" />
          <path d="M26 17L29.5 22L26 27L22.5 22L26 17Z" fill="#D4AF37" />
        </svg>
      );
    case 'formula-light':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="13" y="4" width="14" height="32" rx="2" fill="#0B0D12" stroke="#2A2F3D" strokeWidth="1.5" />
          <circle cx="20" cy="11.5" r="3.2" fill="#C0392B" />
          <circle cx="20" cy="20" r="3.2" fill="#D4AF37" />
          <circle cx="20" cy="28.5" r="3.2" fill="#2ECC71" />
        </svg>
      );
    case 'wall-baduk':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="6" width="28" height="28" stroke="#2A2F3D" strokeWidth="1.4" />
          <line x1="20" y1="6" x2="20" y2="34" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="6" y1="20" x2="34" y2="20" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="20" y1="6" x2="20" y2="20" stroke="#D4AF37" strokeWidth="3" />
          <circle cx="13" cy="13" r="3.5" fill="#D4AF37" />
          <circle cx="27" cy="27" r="3.5" fill="#38BDF8" />
        </svg>
      );
    case 'card-janggi':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <polygon
            points="20,4 33,11.5 33,28.5 20,36 7,28.5 7,11.5"
            fill="#0B0D12"
            stroke="#D4AF37"
            strokeWidth="1.5"
          />
          <path d="M14 14L26 26M26 14L14 26" stroke="#38BDF8" strokeWidth="1.4" />
          <circle cx="20" cy="20" r="3" fill="#D4AF37" />
        </svg>
      );
    case 'point-omok':
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <line x1="8" y1="12" x2="32" y2="12" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="8" y1="20" x2="32" y2="20" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="8" y1="28" x2="32" y2="28" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="12" y1="8" x2="12" y2="32" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="20" y1="8" x2="20" y2="32" stroke="#2A2F3D" strokeWidth="1.2" />
          <line x1="28" y1="8" x2="28" y2="32" stroke="#2A2F3D" strokeWidth="1.2" />
          <circle cx="12" cy="28" r="3.2" fill="#D4AF37" />
          <circle cx="20" cy="20" r="3.2" fill="#D4AF37" />
          <circle cx="28" cy="12" r="3.2" fill="#D4AF37" />
          <circle cx="28" cy="28" r="3.2" fill="#38BDF8" />
        </svg>
      );
  }
}

export function BrandCrest({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <polygon
        points="18,2 32,10 32,26 18,34 4,26 4,10"
        fill="#161922"
        stroke="#D4AF37"
        strokeWidth="1.6"
      />
      <polygon
        points="18,7 27,12.2 27,23.8 18,29 9,23.8 9,12.2"
        fill="none"
        stroke="#D4AF37"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path d="M18 11L23 18L18 25L13 18L18 11Z" fill="#D4AF37" />
    </svg>
  );
}
