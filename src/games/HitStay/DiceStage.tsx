import { useEffect, useRef, useState } from 'react';
import { Dices, ArrowRight } from 'lucide-react';
import type { PlayerId, PlayersMap, SoundEffects } from '../types';
import { ANTE_AMOUNT, rollTargetNumber } from './logic';

interface DiceStageProps {
  round: number;
  isSuddenDeath: boolean;
  firstMover: PlayerId;
  players: PlayersMap;
  carryOverPot: number;
  sound: SoundEffects;
  rolledTarget: number | null;
  onRolled: (target: number) => void;
  onProceedToBetting: () => void;
}

export function DiceStage({
  round,
  isSuddenDeath,
  firstMover,
  players,
  carryOverPot,
  sound,
  rolledTarget,
  onRolled,
  onProceedToBetting,
}: DiceStageProps) {
  const [rolling, setRolling] = useState(false);
  const [displayFace, setDisplayFace] = useState<number>(8);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, []);

  const handleRoll = () => {
    if (rolling || rolledTarget !== null) return;
    sound.playClick();
    setRolling(true);

    const finalTarget = rollTargetNumber();
    let ticks = 0;
    const totalTicks = 9;

    intervalRef.current = window.setInterval(() => {
      ticks += 1;
      setDisplayFace(rollTargetNumber());
      sound.playTimer();

      if (ticks >= totalTicks) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setDisplayFace(finalTarget);
        setRolling(false);
        sound.playPiece();
        onRolled(finalTarget);
      }
    }, 55);
  };

  const shownValue = rolledTarget ?? displayFace;
  const firstMoverAccent = firstMover === 'player1' ? '#D4AF37' : '#38BDF8';

  return (
    <div className="flex flex-1 flex-col items-center justify-center border border-[#2A2F3D] bg-[#161922] px-5 py-8 text-center sm:px-8 sm:py-10">
      <p className="font-display text-xs tracking-[0.24em] text-[#D4AF37]">
        {isSuddenDeath ? `SUDDEN DEATH · ROUND ${round}` : `ROUND ${round} · TARGET D8`}
      </p>

      <h2 className="mt-2 text-xl font-bold text-[#F3F4F6] sm:text-2xl">
        이번 라운드 한계 숫자 결정
      </h2>

      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8B93A7] sm:text-sm">
        8면체 주사위(5~12)를 굴려 목표 한계 숫자를 정합니다. 양측 기본 참가비(앤티) 각{' '}
        {ANTE_AMOUNT}칩이 자동으로 팟에 투입되며, 이번 라운드 선공은{' '}
        <span className="font-bold" style={{ color: firstMoverAccent }}>
          {players[firstMover].name}
        </span>
        입니다.
      </p>

      {/* Octahedron D8 Visual */}
      <div className="relative my-7 flex h-36 w-36 items-center justify-center">
        <svg
          viewBox="0 0 140 140"
          className={`h-full w-full transition-transform duration-150 ${
            rolling ? 'scale-105 rotate-12' : 'scale-100 rotate-0'
          }`}
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="70,6 130,48 112,126 28,126 10,48"
            fill="#0B0D12"
            stroke={rolledTarget !== null ? '#D4AF37' : '#3A4152'}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon
            points="70,18 118,52 104,114 36,114 22,52"
            fill="#D4AF37"
            fillOpacity={rolledTarget !== null ? '0.14' : '0.05'}
            stroke="#D4AF37"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-mono tracking-widest text-[#8B93A7]">
            D8 (5-12)
          </span>
          <span
            data-testid="dice-result-value"
            className={`font-mono text-5xl font-bold tabular-nums ${
              rolledTarget !== null ? 'text-[#D4AF37]' : 'text-[#F3F4F6]'
            }`}
          >
            {rolling || rolledTarget !== null ? shownValue : '?'}
          </span>
        </div>
      </div>

      {carryOverPot > 0 && (
        <p className="mb-4 text-xs font-semibold text-[#2ECC71]">
          이전 라운드 이월 칩 +{carryOverPot}칩이 팟에 합산됩니다
        </p>
      )}

      {rolledTarget === null ? (
        <button
          type="button"
          disabled={rolling}
          onClick={handleRoll}
          className="inline-flex min-h-[50px] items-center justify-center gap-2 bg-[#D4AF37] px-8 py-3 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#E5C158] disabled:opacity-60 whitespace-nowrap"
        >
          <Dices className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{rolling ? '주사위 굴리는 중...' : '8면체 주사위 굴리기'}</span>
        </button>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm font-semibold text-[#F3F4F6]">
            한계 숫자 <span className="font-mono text-[#D4AF37]">{rolledTarget}</span> 확정 · 초기 카드 3장 분배 완료
          </p>
          <button
            type="button"
            onClick={onProceedToBetting}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 bg-[#D4AF37] px-8 py-3 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
          >
            <span>{players[firstMover].name} 1차 베팅 시작</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
