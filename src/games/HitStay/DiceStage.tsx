import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Dices } from 'lucide-react';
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
  const isP1First = firstMover === 'player1';
  const firstMoverAccent = isP1First ? '#EAC46D' : '#93B5D6';
  const firstMoverSymbol = isP1First ? '●' : '◆';

  return (
    <div className="hdp-goldline flex flex-1 flex-col">
      <div
        className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-[#10131D] px-5 py-8 text-center sm:px-8 sm:py-10"
        style={{
          backgroundImage:
            'radial-gradient(65% 55% at 50% 18%, rgba(212, 168, 75, 0.12) 0%, rgba(16, 19, 29, 0) 70%), linear-gradient(180deg, #131723 0%, #0B0D14 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
        }}
      >
        <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
          {isSuddenDeath
            ? `서든데스 ${round}라운드 · 8면체 한계 주사위`
            : `${round}라운드 · 8면체 한계 주사위`}
        </p>

        <h2 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC] sm:text-3xl">
          이번 라운드 한계 숫자 결정
        </h2>

        <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-[#9CA3AF] sm:text-sm">
          8면체 주사위(5~12)를 굴려 목표 한계 숫자를 정합니다. 양측 기본
          참가비 각 {ANTE_AMOUNT}칩이 자동으로 팟에 투입되며, 이번 라운드
          선공은{' '}
          <span
            className="font-kr-display font-bold"
            style={{ color: firstMoverAccent }}
          >
            {firstMoverSymbol} {players[firstMover].name}
          </span>
          입니다.
        </p>

        {/* 입체 8면체(D8) 파셋 주사위 */}
        <div className="relative my-7 flex h-40 w-40 items-center justify-center">
          {/* 외곽 금빛 헤일로 */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-2 rounded-full transition-opacity duration-300 ${
              rolledTarget !== null
                ? 'opacity-100'
                : rolling
                  ? 'opacity-70'
                  : 'opacity-25'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(234, 196, 109, 0.24) 0%, transparent 70%)',
            }}
          />

          <svg
            viewBox="0 0 160 160"
            className={`h-full w-full transition-transform duration-150 ${
              rolling ? 'scale-105 rotate-12' : 'scale-100 rotate-0'
            }`}
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hdpD8Rim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F3E3B8" />
                <stop offset="50%" stopColor="#D4A84B" />
                <stop offset="100%" stopColor="#6E5124" />
              </linearGradient>
              <linearGradient id="hdpD8Body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E2436" />
                <stop offset="55%" stopColor="#111520" />
                <stop offset="100%" stopColor="#090B11" />
              </linearGradient>
            </defs>

            {/* 외곽 8면체 실루엣 */}
            <polygon
              points="80,8 146,48 132,126 80,152 28,126 14,48"
              fill="url(#hdpD8Body)"
              stroke={rolledTarget !== null ? 'url(#hdpD8Rim)' : '#394258'}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* 내부 삼각 파셋 라인 */}
            <polygon
              points="80,22 132,54 118,116 42,116 28,54"
              fill="#D4A84B"
              fillOpacity={rolledTarget !== null ? '0.12' : '0.04'}
              stroke="#EAC46D"
              strokeOpacity={rolledTarget !== null ? '0.55' : '0.25'}
              strokeWidth="1"
            />
            <line
              x1="80"
              y1="8"
              x2="80"
              y2="22"
              stroke="#EAC46D"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <line
              x1="146"
              y1="48"
              x2="132"
              y2="54"
              stroke="#EAC46D"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <line
              x1="14"
              y1="48"
              x2="28"
              y2="54"
              stroke="#EAC46D"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <line
              x1="132"
              y1="126"
              x2="118"
              y2="116"
              stroke="#EAC46D"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <line
              x1="28"
              y1="126"
              x2="42"
              y2="116"
              stroke="#EAC46D"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-sans text-[11px] font-medium tracking-wider text-[#9CA3AF]">
              범위 5~12
            </span>
            <span
              data-testid="dice-result-value"
              className={`font-display text-5xl font-bold tabular-nums leading-none ${
                rolledTarget !== null ? 'text-[#EAC46D]' : 'text-[#F6EEDC]'
              }`}
            >
              {rolling || rolledTarget !== null ? shownValue : '?'}
            </span>
          </div>
        </div>

        {carryOverPot > 0 && (
          <p className="mb-4 border border-[#D4A84B]/40 bg-[#D4A84B]/10 px-3 py-1 font-sans text-xs font-semibold text-[#EAC46D]">
            이전 라운드 이월 칩 +{carryOverPot}칩이 팟에 합산됩니다
          </p>
        )}

        {rolledTarget === null ? (
          <button
            type="button"
            disabled={rolling}
            onClick={handleRoll}
            className="inline-flex min-h-[54px] items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.5)',
            }}
          >
            <Dices className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>한계 숫자 주사위 굴리기</span>
          </button>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <p className="font-sans text-sm font-semibold text-[#F6EEDC]">
              한계 숫자{' '}
              <span className="font-display text-lg font-bold text-[#EAC46D]">
                {rolledTarget}
              </span>{' '}
              확정 · 초기 카드 3장 배분 완료 ({firstMoverSymbol}{' '}
              {players[firstMover].name} 선공)
            </p>
            <button
              type="button"
              onClick={onProceedToBetting}
              className="inline-flex min-h-[54px] items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-9 py-3 font-sans text-sm font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.5)',
              }}
            >
              <span>다음으로</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}