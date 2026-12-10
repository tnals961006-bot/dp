import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Tv } from 'lucide-react';
import type { PlayersMap, SoundEffects } from '../../games/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';
import { isValidRoomCode } from '../../multiplayer/protocol';
import type { ParsedRoomJoinQuery } from '../../utils/qrJoin';
import { DisplayRoomView } from './DisplayRoomView';
import { PhoneRoomView } from './PhoneRoomView';

interface MultiplayerHubProps {
  players: PlayersMap;
  sound: SoundEffects;
  roomSync: UseRoomSyncResult;
  onSwitchToLocalMode: () => void;
  initialQrJoin?: ParsedRoomJoinQuery | null;
}

export function MultiplayerHub({
  players,
  sound,
  roomSync,
  onSwitchToLocalMode,
  initialQrJoin = null,
}: MultiplayerHubProps) {
  const [p1Code, setP1Code] = useState<string>(initialQrJoin?.roomCode ?? '');
  const [p2Code, setP2Code] = useState<string>(initialQrJoin?.roomCode ?? '');
  const [p1Name, setP1Name] = useState<string>(players.player1.name);
  const [p2Name, setP2Name] = useState<string>(players.player2.name);

  const [joinRole, setJoinRole] = useState<'p1' | 'p2'>(initialQrJoin?.role === 'p2' ? 'p2' : 'p1');
  useEffect(() => {
    if (!initialQrJoin) return;
    setP1Code(initialQrJoin.roomCode);
    setP2Code(initialQrJoin.roomCode);
    setJoinRole(initialQrJoin.role ?? 'p1');
  }, [initialQrJoin]);

  if (roomSync.restoring) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <p role="status" className="font-kr-display text-lg text-[#F3E3B8]">
          {roomSync.connectionError ?? '기존 방에 다시 연결하고 있어요…'}
        </p>
        <button type="button" className="min-h-11 border border-white/20 px-5 text-sm text-[#CFC6B4]"
          onClick={() => void roomSync.leaveRoom()}>
          복귀 취소
        </button>
      </section>
    );
  }

  // Active room view routing (auto-restored on refresh via localStorage)
  if (roomSync.roomCode && roomSync.role === 'display') {
    return <DisplayRoomView roomSync={roomSync} sound={sound} />;
  }
  if (
    roomSync.roomCode &&
    (roomSync.role === 'p1' || roomSync.role === 'p2')
  ) {
    return (
      <PhoneRoomView
        role={roomSync.role}
        roomSync={roomSync}
        sound={sound}
      />
    );
  }

  const isBusy = roomSync.status === 'connecting';
  const base = import.meta.env.BASE_URL;

  if (initialQrJoin && isBusy) {
    return (
      <p role="status" data-testid="qr-autojoin-notice" className="border-l-2 border-[#D9BE7E] pl-3 text-sm text-[#E9DDBF]">
        방 <strong className="font-display tabular-nums text-[#F3E3B8]">{initialQrJoin.roomCode}</strong>에서 내 자리를 확인하고 있어요…
      </p>
    );
  }

  // 방 번호를 직접 입력할 때는 선택한 자리에만 입장한다.
  const code = joinRole === 'p1' ? p1Code : p2Code;
  const setCode = joinRole === 'p1' ? setP1Code : setP2Code;
  const name = joinRole === 'p1' ? p1Name : p2Name;
  const setName = joinRole === 'p1' ? setP1Name : setP2Name;
  const roleColor = joinRole === 'p1' ? '#D9BE7E' : '#9DC2E8';

  return (
    <div className="flex flex-1 flex-col gap-6 sm:gap-8">
      {!roomSync.isConfigured && (
        <div role="status" data-testid="firebase-placeholder-banner" className="flex flex-col gap-3 border-l-2 border-[#D13838] pl-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2 text-sm text-[#E9DDBF]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E56B5E]" aria-hidden="true" />
            <span>실시간 연결 설정(Firebase)이 아직 없어서 TV + 폰 모드를 쓸 수 없어요. 한 기기 모드는 그대로 할 수 있어요.</span>
          </div>
          <button
            type="button"
            onClick={() => { sound.click(); onSwitchToLocalMode(); }}
            className="h-10 shrink-0 border border-white/15 px-3 text-xs font-bold text-[#E9DDBF] hover:border-[#D9BE7E]"
          >
            한 기기 모드로
          </button>
        </div>
      )}

      {roomSync.connectionError && (
        <p role="alert" className="flex items-start gap-2 border-l-2 border-[#D13838] pl-3 text-sm text-[#FCA5A5]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{roomSync.connectionError}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
        {/* TV에서 */}
        <section aria-labelledby="hub-tv" className={initialQrJoin ? 'order-2 lg:order-1' : ''}>
          <div className="border-b border-white/10 pb-3">
            <p className="text-xs text-[#9F9378]">스탠바이미·TV에서</p>
            <h2 id="hub-tv" className="mt-0.5 font-kr-display text-xl font-black text-[#F6EEDC] sm:text-3xl">TV로 열기</h2>
          </div>
          <ul className="divide-y divide-white/10 text-sm text-[#CFC6B4]">
            <li className="py-3">TV에 무대와 QR이 떠요. 폰으로 찍으면 빈 자리로 바로 들어와요</li>
            <li className="py-3">지원 기기에서는 TV와 폰의 화면을 켜 둬요</li>
            <li className="py-3">새로고침해도 하던 게임이 이어져요</li>
          </ul>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              sound.click();
              void roomSync.createRoomAsDisplay({
                names: { p1: players.player1.name, p2: players.player2.name },
                pieces: { p1: players.player1.pieces, p2: players.player2.pieces },
              });
            }}
            className="hdp-goldline mt-2 block w-full disabled:opacity-50"
          >
            <span className="flex h-14 items-center justify-center gap-2 bg-gradient-to-b from-[#F3E3B8] via-[#D9BE7E] to-[#A9873F] font-kr-display text-lg font-black text-[#1A1206]">
              <Tv className="h-5 w-5" aria-hidden="true" />
              {isBusy ? '방 만드는 중…' : 'TV에 방 만들기'}
            </span>
          </button>
        </section>

        {/* 폰으로 */}
        <section aria-labelledby="hub-phone" className={initialQrJoin ? 'order-1 lg:order-2' : ''}>
          <div className="border-b border-white/10 pb-3">
            <p className="text-xs text-[#9F9378]">QR 대신 코드로 들어갈 때</p>
            <h2 id="hub-phone" className="mt-0.5 font-kr-display text-xl font-black text-[#F6EEDC] sm:text-3xl">폰으로 들어가기</h2>
          </div>

          <div role="tablist" aria-label="내 자리" className="grid grid-cols-2 gap-3 border-b border-white/10">
            {(['p1', 'p2'] as const).map((r) => {
              const on = joinRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => { sound.click(); setJoinRole(r); }}
                  className={`flex items-center gap-2 border-b-2 py-3 text-left text-sm font-bold transition-colors ${on ? 'text-[#F6EEDC]' : 'border-transparent text-[#8C8578] hover:text-[#CFC6B4]'}`}
                  style={{ borderColor: on ? (r === 'p1' ? '#D9BE7E' : '#9DC2E8') : 'transparent' }}
                >
                  <img src={`${base}piece-${r === 'p1' ? 'gold' : 'blue'}-3d.webp`} alt="" aria-hidden="true" className={`h-6 w-6 ${on ? '' : 'opacity-40 grayscale'}`} />
                  {r === 'p1' ? '플레이어 1' : '플레이어 2'}
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto] gap-3">
            <div>
              <label htmlFor={`${joinRole}-join-name`} className="block text-xs text-[#9F9378]">이름</label>
              <input
                id={`${joinRole}-join-name`}
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-12 w-full border-b border-white/20 bg-transparent font-kr-display text-xl font-black text-[#F6EEDC] focus:outline-none"
                style={{ borderColor: undefined }}
              />
            </div>
            <div>
              <label htmlFor={`${joinRole}-room-code`} className="block text-xs text-[#9F9378]">방 코드 4자리</label>
              <input
                id={`${joinRole}-room-code`}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="mt-1 h-12 w-32 border-b border-white/20 bg-transparent text-center font-display text-2xl font-semibold tracking-[0.25em] tabular-nums placeholder:text-[#4A4436] focus:outline-none"
                style={{ color: roleColor }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy || !isValidRoomCode(code)}
            onClick={() => {
              sound.click();
              void roomSync.joinRoomAsPlayer(code, { role: joinRole, name });
            }}
            className="mt-5 flex h-14 w-full items-center justify-center gap-2 border font-kr-display text-lg font-black transition-colors disabled:cursor-not-allowed disabled:opacity-35"
            style={{ borderColor: roleColor, color: roleColor, background: 'linear-gradient(180deg, rgba(42,33,19,0.6), rgba(16,12,9,0.8))' }}
          >
            {joinRole === 'p1' ? '플레이어 1로 입장하기' : '플레이어 2로 입장하기'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="mt-2 text-xs text-[#9F9378]">내 비밀 정보는 내 폰에만 보여요</p>
        </section>
      </div>
    </div>
  );
}
