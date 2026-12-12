import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crown, EyeOff, LockKeyhole, X } from 'lucide-react';
import { GAMES_REGISTRY, getGameById } from '../games/registry';
import type { GameId, PlayersMap, SoundEffects } from '../games/types';
import {
  advanceSeries, createSeries, projectSeriesPrivate, seriesInputError, submitChoice,
} from '../multiplayer/seriesEngine';
import { sanitizeNickname, toggleTournamentSelection } from '../utils/tournament';
import { GameArt } from './common/GameArt';
import { CountdownRing } from './common/CountdownRing';
import { HoldToConfirmButton } from './common/HoldToConfirmButton';

interface FinalsSetupModalProps {
  players: PlayersMap;
  sound: SoundEffects;
  onClose: () => void;
  onStartTournament: (selectedGames: GameId[]) => void;
}

export function FinalsSetupModal({ players, sound, onClose, onStartTournament }: FinalsSetupModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => createSeries('local'));
  const [mode, setMode] = useState<'intro' | 'pass' | 'choose' | 'reveal' | 'manual'>('intro');
  const [choice, setChoice] = useState<GameId | null>(null);
  const [manual, setManual] = useState<GameId[]>([]);
  const [quitting, setQuitting] = useState(false);
  const names = {
    p1: sanitizeNickname(players.player1.name, 'player1'),
    p2: sanitizeNickname(players.player2.name, 'player2'),
  };
  const ban = draft.phase === 'draft-ban' || draft.phase === 'ban-reveal';
  const role = (ban ? draft.bans : draft.picks).p1 ? 'p2' : 'p1';
  const mine = projectSeriesPrivate(draft, role);
  const manualMode = mode === 'manual';
  const label = ban ? '비밀 밴' : '비밀 픽';
  const lineup = manualMode ? manual : draft.lineup.map(slot => slot.gameId);
  const title = (id: GameId) => getGameById(id).title;

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => { dialog.current?.scrollTo(0, 0); }, [mode, role, draft.counting, quitting]);

  function leave() {
    if (mode === 'intro' || manualMode) onClose();
    else setQuitting(true);
  }
  function submit() {
    if (!choice || mode !== 'choose' || seriesInputError(draft, role, {
      type: 'SERIES', command: ban ? 'SUBMIT_BAN' : 'SUBMIT_PICK', gameId: choice,
    })) return;
    sound.lockAction();
    const next = submitChoice(draft, role, choice, Date.now());
    setDraft(next);
    setChoice(null);
    setMode(next.counting ? 'reveal' : 'pass');
  }

  return (
    <dialog className="draft-room" ref={dialog} aria-label="결승전 준비" data-testid="finals-setup-modal"
      onCancel={e => { e.preventDefault(); if (quitting) setQuitting(false); else leave(); }}>
      <header>
        <Crown size={18}/> 결승전 · 3판 2선승
        <button type="button" aria-label="결승전 설정 닫기" onClick={leave}><X size={20}/></button>
      </header>
      {quitting ? <div className="draft-pass">
        <h2>대진 선정을 그만둘까요?</h2>
        <button className="club-cta" onClick={() => setQuitting(false)}>계속하기</button>
        <button className="min-h-12" onClick={onClose}>선택을 지우고 로비로</button>
      </div> : mode === 'intro' ? <>
        <h2>상대의 주종목을 막아라</h2>
        <p>기기를 번갈아 들고 한 종목씩 제외한 뒤, 남은 종목 중 자신 있는 한 가지를 고르세요.</p>
        <div className="draft-intro">
          <div><b>01　비밀 밴</b><span>둘이 같은 종목을 막으면 그 하나만 빠집니다.</span></div>
          <div><b>02　비밀 픽</b><span>첫 번째 선수의 픽이 1세트, 두 번째 선수의 픽이 2세트가 됩니다.</span></div>
          <div><b>03　대진 공개</b><span>같은 픽은 1세트에 배정하고, 빈 세트는 추첨합니다.</span></div>
        </div>
        <p>세트 승리 +1 피스 · 우승 보너스 +3 피스</p>
        <button className="club-cta" onClick={() => { sound.playCurtain(); setMode('pass'); }}>비밀 밴 · 픽 시작 <ArrowRight size={18}/></button>
        <button className="draft-alt" onClick={() => { sound.click(); setMode('manual'); }}>직접 세 종목 고르기</button>
      </> : mode === 'pass' ? <div className="draft-pass" key={role}>
        <EyeOff size={34}/>
        <p>{ban ? '1단계' : '2단계'} · {label}</p>
        <h2 style={{color:role === 'p1' ? '#f2d39b' : '#a9d2fe'}}>{names[role]} 님 차례</h2>
        <p>본인만 화면을 볼 수 있게 기기를 넘겨주세요.</p>
        <button className="club-cta" onClick={() => { sound.click(); setMode('choose'); }}>내 화면 열기 <ArrowRight size={17}/></button>
      </div> : mode === 'choose' || manualMode ? <>
        <h2>{manualMode ? '세 종목을 순서대로 선택하세요' : `${names[role]} · ${label}`}</h2>
        <p>{manualMode ? '선택한 종목을 다시 누르면 순서에서 빠집니다.' : ban ? '결승전에서 제외할 종목을 골라 주세요.' : '남은 종목 중 자신 있는 한 가지를 고르세요.'}</p>
        <div className="draft-grid">
          {GAMES_REGISTRY.map(game => {
            const id = game.id;
            const order = manual.indexOf(id);
            const selected = manualMode ? order >= 0 : choice === id;
            const excluded = !manualMode && !ban && !mine.availableForPick.includes(id);
            return <button key={id} type="button" aria-pressed={selected} data-testid={'local-' + id}
              disabled={excluded || (manualMode && !selected && manual.length === 3)}
              onClick={() => { sound.click(); if (manualMode) setManual(toggleTournamentSelection(manual, id)); else setChoice(id); }}>
              <GameArt id={id} />
              <b>{game.title}</b>
              <span>{excluded ? '제외됨' : manualMode && selected ? `${order + 1}세트` : game.category}</span>
            </button>;
          })}
        </div>
        {manualMode ? <>
          <p>{manual.map(title).join(' → ') || '선택한 종목이 없습니다.'}</p>
          <button className="club-cta" disabled={manual.length !== 3} onClick={() => onStartTournament(manual)}>결승전 시작 · {manual.length} / 3</button>
        </> : <HoldToConfirmButton key={choice} disabled={!choice} onConfirm={submit} variant={ban ? 'red' : role==='p1'?'gold':'steel'}>
          <LockKeyhole size={15}/>{choice && title(choice) + ' · '}{label} 확정
        </HoldToConfirmButton>}
      </> : draft.counting ? <div className="draft-pass">
        <CountdownRing seconds={3} label={ban ? '제외 종목 공개' : '대진 공개'} onTick={sound.heartbeatTick}
          onComplete={() => {
            sound.dramaticReveal();
            setDraft(advanceSeries(draft, draft.deadline!));
          }} />
        <p>이제 두 사람이 함께 보세요.</p>
      </div> : ban ? <>
        <h2>{draft.bans.p1 === draft.bans.p2 ? '같은 종목을 막았습니다' : '제외 종목 공개'}</h2>
        <div className="draft-intro">
          {(['p1', 'p2'] as const).map(r => <div key={r}><b>{names[r]}</b><s>{title(draft.bans[r]!)}</s></div>)}
        </div>
        <button className="club-cta" onClick={() => {
          sound.playCurtain(); setDraft(advanceSeries(draft, draft.deadline!)); setMode('pass');
        }}>비밀 픽으로 <ArrowRight size={17}/></button>
      </> : <>
        <h2>결승전 대진표</h2>
        <p>먼저 2승을 거두면 우승합니다.{lineup.includes('card-janggi') && ' 카드 장기는 단판입니다.'}</p>
        <div className="draft-lineup">
          {draft.lineup.map(({gameId,pickedBy},i) => <div key={gameId} style={{animationDelay: i * 260 + 'ms'}}>
            <span>{i+1}세트</span>
            <GameArt id={gameId}/>
            <b>{title(gameId)}</b>
            <span>{pickedBy === 'both' ? '공통 픽' : pickedBy === 'random' ? '추첨' : names[pickedBy] + ' 픽'}</span>
          </div>)}
        </div>
        <button className="club-cta" onClick={() => onStartTournament(lineup)}>1세트 · {title(lineup[0])} 시작 <ArrowRight size={17}/></button>
      </>}
    </dialog>
  );
}
