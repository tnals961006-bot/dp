import { GAME_HOOKS } from '../games/hooks';
import { useState } from 'react';
import { Crown, RotateCcw, Volume2, VolumeX, Shuffle, Pencil, Tv, Smartphone, Clock3, ChevronRight } from 'lucide-react';
import { GAMES_REGISTRY } from '../games/registry';
import type { GameId, PlayerId, PlayersMap, SoundEffects } from '../games/types';
import type { ConnectionMode } from '../multiplayer/types';
import type { UseRoomSyncResult } from '../hooks/useRoomSync';
import type { ParsedRoomJoinQuery } from '../utils/qrJoin';
import { BrandCrest } from './common/GameEmblem';
import { MultiplayerHub } from './multiplayer/MultiplayerHub';
import { ScaleControl } from './common/ScaleControl';

import { GameArt } from './common/GameArt';
import './lobby.css';

interface LobbyProps {
  players: PlayersMap;
  sound: SoundEffects;
  connectionMode: ConnectionMode;
  onChangeConnectionMode: (mode: ConnectionMode) => void;
  roomSync: UseRoomSyncResult;
  initialQrJoin?: ParsedRoomJoinQuery | null;
  onUpdateNickname: (playerId: PlayerId, name: string) => void;
  onResetPieces: () => void;
  onSelectGame: (gameId: GameId) => void;
  onOpenFinalsSetup: () => void;
}

export function Lobby({
  players,
  sound,
  connectionMode,
  onChangeConnectionMode,
  roomSync,
  initialQrJoin = null,
  onUpdateNickname,
  onResetPieces,
  onSelectGame,
  onOpenFinalsSetup,
}: LobbyProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const isInActiveRoom = roomSync.restoring || Boolean(roomSync.roomCode && roomSync.role);
  const base = import.meta.env.BASE_URL;

  const hub = (
    <MultiplayerHub
      players={players}
      sound={sound}
      roomSync={roomSync}
      initialQrJoin={initialQrJoin}
      onSwitchToLocalMode={() => onChangeConnectionMode('local')}
    />
  );

  // 경기 중에는 컨트롤러 공간을 헤더와 하단 메뉴가 차지하지 않도록 한다.
  if (isInActiveRoom || (initialQrJoin && roomSync.status === 'connecting')) {
    return <main className="flex min-h-dvh flex-col px-3 py-3 sm:py-5">{hub}</main>;
  }

  const side = (id: PlayerId) => {
    const { name, pieces } = players[id];
    const left = id === 'player1';
    return (
      <div className={'duel-side ' + (left ? 'gold' : 'blue')}>
        <img alt="" src={base + (left ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp')} />
        <div>
          <label>
            <Pencil size={13} aria-hidden />
            <input type="text" maxLength={12} value={name}
              aria-label={`플레이어 ${left ? 1 : 2} 이름 (눌러서 바꾸기)`}
              placeholder={left ? '플레이어 1' : '플레이어 2'}
              onFocus={e => e.target.select()}
              onChange={e => onUpdateNickname(id, e.target.value)} />
          </label>
          <span aria-label={`${name} 피스 ${pieces}개`}><b>{pieces}</b> 피스</span>
        </div>
      </div>
    );
  };
  const local = connectionMode === 'local';
  return (
    <div className="club">
      <header className="club-head">
        <h1 className="font-display"><BrandCrest className="size-9" />HOME DEVIL’S PLAN</h1>
        <div role="tablist" aria-label="플레이 방식">
          {(['local', 'multiplayer'] as const).map(mode =>
            <button key={mode} type="button" role="tab" id={'mode-tab-' + mode}
              aria-selected={connectionMode === mode}
              disabled={roomSync.status === 'connecting'}
              onClick={() => { sound.click(); onChangeConnectionMode(mode); }}>
              {mode === 'local' ? <><Smartphone />한 기기로 함께</> : <><Tv />TV + 각자 폰</>}
            </button>)}
        </div>
        <div className="club-tools">
          <ScaleControl onClick={() => sound.click()} />
          <button type="button" onClick={sound.toggleMute} aria-label={sound.isMuted ? '효과음 켜기' : '효과음 끄기'}>
            {sound.isMuted ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>
        </div>
      </header>
      <main>
        <section className="club-stage" aria-label="오늘의 대결"
          style={{ backgroundImage: `url(${base}bg-stage-arena.webp)` }}>
          {side('player1')}
          <div className="duel-center">
            <span className="duel-kicker"><i/>둘만의 두뇌 서바이벌<i/></span>
            <strong className="hdp-gold-text">{local ? '3판 2선승 결승전' : 'TV 대결'}</strong>
            {local ? <button type="button" className="club-cta" aria-label="결승전 3판 2선승 모드 열기"
              onClick={() => { sound.click(); onOpenFinalsSetup(); }}>
              <Crown size={17} />결승전 열기<ChevronRight size={17}/>
            </button> : <p>TV 한 대와 스마트폰 두 대</p>}
          </div>
          {side('player2')}
        </section>
        {local ? <section aria-label="종목 선택">
          <div className="club-bar">
            <h2>자유 대결</h2>
            <span>승리 +1 피스 · 결승 우승 +3 피스</span>
            <div className="club-options">
              {confirmingReset ? <>
                <button type="button" className="text-red-300" onClick={() => { onResetPieces(); setConfirmingReset(false); }}>피스 0으로</button>
                <button type="button" onClick={() => setConfirmingReset(false)}>취소</button>
              </> : <>
                <button type="button" onClick={() => { sound.click(); setConfirmingReset(true); }}><RotateCcw/>피스 초기화</button>
                <button type="button" onClick={() => {
                  sound.cardFlip();
                  onSelectGame(GAMES_REGISTRY[Math.floor(Math.random() * GAMES_REGISTRY.length)].id);
                }}><Shuffle/>랜덤 한 판</button>
              </>}
            </div>
          </div>
          <div className="game-shelf">
            {GAMES_REGISTRY.map(game =>
              <button type="button" key={game.id} data-game={game.id} onClick={() => {
                sound.cardFlip(); onSelectGame(game.id);
              }}>
                <GameArt id={game.id} />
                <span className="shelf-tag">0{game.order}<i/>{game.category}</span>
                <strong>{game.title}</strong>
                <span className="shelf-hook">{GAME_HOOKS[game.id]}</span>
                <span className="shelf-time"><Clock3 size={12}/>{game.duration}<ChevronRight size={14}/></span>
              </button>
            )}
          </div>
        </section> : <section className="pt-5">{hub}</section>}
      </main>
      <footer>게임 아이콘 <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a> · Delapouite, Lorc · CC BY 3.0</footer>
    </div>
  );
}
