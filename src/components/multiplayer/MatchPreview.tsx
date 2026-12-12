import { Crown } from 'lucide-react';
import type { GameDefinition } from '../../games/types';
import { GAME_HOOKS } from '../../games/hooks';
import type { PlayerRole, PublicRoomState } from '../../multiplayer/types';
import { GameArt } from '../common/GameArt';
import { P_THEME, PIECE_IMG } from './arena/Arena';
import { QUICK_RULES } from '../../games/quickRules';

export function MatchPreview({ names, pieces, game, ready }: {
  names: PublicRoomState['names'];
  pieces: PublicRoomState['pieces'];
  game: GameDefinition | null;
  ready: Partial<Record<PlayerRole, boolean>>;
}) {
  const plate = (role: PlayerRole) => {
    const theme = P_THEME[role];
    return (
      <div className="match-seat" style={{ color: theme.bright, borderColor: theme.main,
        background: theme.panel, boxShadow: ready[role] ? '0 0 2em ' + theme.glow : undefined }}>
        <img alt="" src={role === 'p1' ? PIECE_IMG.gold : PIECE_IMG.blue}/>
        <strong className="font-kr-display truncate">{names[role]}</strong>
        <span>{theme.label}　·　피스 {pieces[role]}</span>
        <b className="hdp-chamfer" style={ready[role] ? { background: theme.bright, color: '#111724' } : undefined}>
          {ready[role] ? '✓ 준비 완료' : game ? '준비 중' : '입장 완료'}
        </b>
      </div>
    );
  };
  return (
    <div className="match-preview" data-testid="match-preview">
      {plate('p1')}
      <div className="match-center" key={game?.id ?? 'open'}>
        {game ? <>
          <GameArt id={game.id}/>
          <small>{game.category}　·　약 {game.duration}</small>
          <strong className="font-kr-display">{game.title}</strong>
          <span>{GAME_HOOKS[game.id]}</span>
          <p>{QUICK_RULES[game.id].first}</p>
        </> : <>
          <Crown size="6em" strokeWidth={1.2} />
          <small>두 선수 입장 완료</small>
          <strong className="font-kr-display">오늘의 승부는?</strong>
          <span>3판 2선승 결승전　/　자유 대결</span>
          <p>두 사람 중 한 명이 폰에서 골라 주세요.</p>
        </>}
      </div>
      {plate('p2')}
    </div>
  );
}
