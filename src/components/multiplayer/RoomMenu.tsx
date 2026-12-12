import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { canRequestExit } from '../../multiplayer/protocol';
import type { PlayerRole } from '../../multiplayer/types';
import type { UseRoomSyncResult } from '../../hooks/useRoomSync';

export function RoomMenu({ sync, role }: { sync: UseRoomSyncResult; role: PlayerRole }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const room = sync.publicState;
  const request = room?.exitRequest;
  const asking = request?.by === role;
  const canEnd = room && canRequestExit(room);
  useEffect(() => { setOpen(false); }, [room?.sessionId, request?.id]);
  useEffect(() => {
    const dialog = ref.current!;
    if (open) dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return <>
    <button type="button" aria-label="방 메뉴" onClick={() => setOpen(true)}
      className="flex size-11 items-center justify-center border border-white/15"><Menu size={18}/></button>
    <dialog className="draft-room" ref={ref} onCancel={() => setOpen(false)}>
      <header>방 {sync.roomCode}<button aria-label="방 메뉴 닫기" onClick={() => setOpen(false)}><X size={20}/></button></header>
      <h2>경기를 나갈까요?</h2>
      {canEnd && !request && !sync.paused && <>
        <p>상대가 동의하면 {room.seriesViewJson ? '결승전 전체' : '이번 경기'}를 중단합니다. 방과 이미 얻은 피스는 유지됩니다.</p>
        <button className="draft-alt" onClick={() => {
          setOpen(false); void sync.sendGameAction({ type: 'ASK_EXIT' });
        }}>대기실 복귀 요청</button>
      </>}
      <button className="club-cta" onClick={() => setOpen(false)}>계속하기</button>
      <div className="mt-5 border-t border-white/15 pt-4">
        <p>이 폰만 나가면 같은 브라우저로 다시 입장해야 합니다.</p>
        <button className="mt-2 inline-flex min-h-12 items-center gap-2 text-sm text-red-300"
          onClick={() => void sync.leaveRoom()}><LogOut size={16}/>이 폰만 나가기</button>
      </div>
    </dialog>
    {canEnd && request && !sync.paused && <div role="status" className="fixed inset-x-2 top-2 z-[80] mx-auto max-w-md space-y-2 border border-[#cfa756] bg-[#131925] p-4 text-center text-sm text-[#f4dfb3] shadow-xl">
      <p>{asking ? '상대의 동의를 기다립니다.' : `${room.names[request.by]} 님이 대기실 복귀를 요청했어요.`}</p>
      <p>{room.seriesViewJson ? '결승전 전체' : '이번 경기'}가 중단되고 획득한 피스는 유지됩니다.</p>
      <div className="flex gap-2">
        <button className="min-h-11 flex-1 border border-white/25" onClick={() => void sync.sendGameAction({ type: 'ANSWER_EXIT', id: request.id, accept: false})}>
          {asking ? '요청 취소' : '계속 경기하기'}
        </button>
        {!asking && <button className="min-h-11 flex-1 bg-[#ecd094] font-bold text-[#100e0c]"
          onClick={() => void sync.sendGameAction({ type: 'ANSWER_EXIT', id: request.id, accept: true})}>동의하고 복귀</button>}
      </div>
    </div>}
  </>;
}
