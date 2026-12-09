import { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import type { PlayersMap, SoundEffects } from '../games/types';
import { GAMES_REGISTRY } from '../games/registry';
import type { MatchHistoryEntry } from '../utils/matchHistory';
import { summarizeHistory } from '../utils/matchHistory';

interface MatchHistoryPanelProps {
  history: readonly MatchHistoryEntry[];
  players: PlayersMap;
  sound: SoundEffects;
  onClear: () => void;
}

const VISIBLE = 8;

function formatWhen(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}.${dd} ${hh}:${mi}`;
}

/**
 * 최근 전적 기록판 (boardgame.io의 게임 로그 개념을 가볍게 차용)
 * - 두 사람의 누적 상대 전적, 게임별 승수, 최근 경기 목록을 보여줍니다.
 */
export function MatchHistoryPanel({
  history,
  players,
  sound,
  onClear,
}: MatchHistoryPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const summary = summarizeHistory(history);
  const total = summary.wins.player1 + summary.wins.player2;
  const p1Pct = total === 0 ? 50 : (summary.wins.player1 / total) * 100;

  return (
    <section
      aria-labelledby="match-history-title"
      className="border border-[#283044] bg-[#141824]/80 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 shrink-0 text-[#D4A84B]" aria-hidden="true" />
          <h2 id="match-history-title" className="text-base font-bold text-[#F3F4F6]">
            최근 전적
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#6B7280]">
            {total}경기
          </span>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              if (!confirming) {
                setConfirming(true);
                return;
              }
              setConfirming(false);
              onClear();
            }}
            onBlur={() => setConfirming(false)}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors ${
              confirming
                ? 'border-[#C0392B] bg-[#C0392B]/15 text-[#F5B7B1]'
                : 'border-[#283044] text-[#8B93A7] hover:text-[#F3F4F6]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {confirming ? '한 번 더 누르면 삭제' : '기록 지우기'}
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <p className="mt-3 text-sm text-[#8B93A7]">
          아직 기록이 없어요. 게임을 끝내면 승패가 여기에 자동으로 쌓입니다.
        </p>
      ) : (
        <>
          {/* 상대 전적 바 */}
          <div className="mt-4">
            <div className="flex items-end justify-between text-sm">
              <span className="font-semibold text-[#EAC46D]">
                P1 ● {players.player1.name}
                <span className="ml-2 font-mono text-lg tabular-nums">
                  {summary.wins.player1}
                </span>
              </span>
              {summary.streak && summary.streak.count >= 2 && (
                <span className="text-xs text-[#B4BCCF]">
                  {players[summary.streak.playerId].name} {summary.streak.count}연승 중
                </span>
              )}
              <span className="font-semibold text-[#93B5D6]">
                <span className="mr-2 font-mono text-lg tabular-nums">
                  {summary.wins.player2}
                </span>
                {players.player2.name} ◆ P2
              </span>
            </div>
            <div
              className="mt-2 flex h-2 w-full overflow-hidden bg-[#0B0D14]"
              role="img"
              aria-label={`상대 전적 ${summary.wins.player1} 대 ${summary.wins.player2}`}
            >
              <div className="h-full bg-[#D4A84B] transition-all duration-500" style={{ width: `${p1Pct}%` }} />
              <div className="h-full flex-1 bg-[#6B8CAE]" />
            </div>
          </div>

          {/* 게임별 승수 */}
          <div className="mt-4 flex flex-wrap gap-2">
            {GAMES_REGISTRY.filter((g) => summary.byGame[g.id]).map((g) => {
              const rec = summary.byGame[g.id]!;
              return (
                <span
                  key={g.id}
                  className="border border-[#283044] bg-[#0B0D14] px-2 py-1 text-xs text-[#B4BCCF]"
                >
                  {g.title}{' '}
                  <span className="font-mono tabular-nums text-[#EAC46D]">{rec.player1}</span>
                  <span className="text-[#6B7280]">:</span>
                  <span className="font-mono tabular-nums text-[#93B5D6]">{rec.player2}</span>
                </span>
              );
            })}
          </div>

          {/* 최근 경기 목록 */}
          <ol className="mt-4 divide-y divide-[#283044] border-t border-[#283044]">
            {history.slice(0, VISIBLE).map((h) => {
              const game = GAMES_REGISTRY.find((g) => g.id === h.gameId);
              const isP1 = h.winnerId === 'player1';
              return (
                <li key={h.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-[84px] shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums text-[#6B7280]">
                    {formatWhen(h.playedAt)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[#D1D5DB]">
                    {game?.title ?? h.gameId}
                    {h.isFinals && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#D4A84B]">결승</span>
                    )}
                    {h.scoreSummary && (
                      <span className="ml-2 text-xs text-[#8B93A7]">{h.scoreSummary}</span>
                    )}
                  </span>
                  <span
                    className="shrink-0 text-xs font-semibold"
                    style={{ color: isP1 ? '#EAC46D' : '#93B5D6' }}
                  >
                    {isP1 ? 'P1 ●' : 'P2 ◆'} {h.winnerName} 승
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
