import { DecisiveMomentCard } from '../common/DecisiveMomentCard';
import { useEffect, useRef, useState } from 'react';
import { Crown, LockKeyhole, Shuffle, Trophy } from 'lucide-react';
import { getGameById } from '../../games/registry';
import { GAME_HOOKS } from '../../games/hooks';
import type { GameId, SoundEffects } from '../../games/types';
import { P_STYLE } from '../../multiplayer/views';
import type { PlayerRole, PublicRoomState } from '../../multiplayer/types';
import {
  SERIES_GAMES, showingLastMove, type SeriesHostState, type SeriesAction, type SeriesPrivateView,
  type SeriesPublicView, type SeriesSlot,
} from '../../multiplayer/seriesEngine';
import { recordFinal, celebrateOnce, finalEarnings, seasonProfile } from '../../multiplayer/seriesSeason';
import { RoundGuide } from './RoundGuide';
import { fireConfetti } from '../../utils/confetti';
import { GameEmblem } from '../common/GameEmblem';
import { HoldToConfirmButton } from '../common/HoldToConfirmButton';
import { ChamferBox, PIECE_IMG } from './arena/Arena';
import './series.css';

type Names = PublicRoomState['names'];
const players = ['p1', 'p2'] as const;
const title = (id: GameId) => getGameById(id).title;
const isBan = (s: SeriesPublicView) => s.phase === 'draft-ban' || s.phase === 'ban-reveal';
const isDraft = (s: SeriesPublicView) => isBan(s) || s.phase === 'draft-pick' || s.counting;
const isReplay = (s: SeriesPublicView) => s.phase === 'set-result' && !!s.lineup[s.currentSetIndex].draws
  && !s.lineup[s.currentSetIndex].winner;

function lastMoment(s: SeriesPublicView) {
  if (s.phase === 'series-finished') return s.lineup[s.currentSetIndex]?.moment;
  if (s.phase === 'set-result' && !isReplay(s)) return s.lineup[s.currentSetIndex - 1]?.moment;
}

function SeriesEmblem({ gameId, className }: { gameId: GameId; className: string }) {
  return <GameEmblem gameId={gameId} className={className} accent={gameId === 'formula-light' ? '#93B5D6' : undefined} />;
}

function ColorName({ role, names }: { role: PlayerRole; names: Names }) {
  return <span style={{ color: P_STYLE[role].text }}>{P_STYLE[role].symbol} {names[role]}</span>;
}

function Score({ s }: { s: SeriesPublicView }) {
  return (
    <span className="whitespace-nowrap font-display font-bold tabular-nums">
      <span className="text-[#EAC46D]">● {s.wins.p1}</span>
      <span className="text-[#E9DFCD]"> : </span>
      <span className="text-[#93B5D6]">{s.wins.p2} ◆</span>
    </span>
  );
}

export function SeriesScoreHeader({ s }: { s: SeriesPublicView }) {
  const index = showingLastMove(s) && !s.seriesWinner && !isReplay(s) ? s.currentSetIndex - 1 : s.currentSetIndex;
  return (
    <div className="series-score" data-testid="series-score">
      <strong>결승전 · {index + 1}세트</strong>
      <Score s={s} />
      <span className="flex items-center gap-[0.5em]">
        {s.lineup.map((slot, i) => (
          <span key={slot.gameId} aria-label={`${i + 1}세트 ${title(slot.gameId)}`}
            style={{ color: slot.winner ? P_STYLE[slot.winner].text : i === index ? '#F9E8C7' : '#827664' }}>
            {slot.winner ? P_STYLE[slot.winner].symbol : i === index ? '◉' : '○'}
          </span>
        ))}
      </span>
    </div>
  );
}

function Source({ slot }: { slot: SeriesSlot }) {
  if (slot.pickedBy === 'random') return <span className="inline-flex items-center gap-1"><Shuffle size="1em" /> 무작위 배정</span>;
  if (slot.pickedBy === 'both') return <span><span className="text-[#EAC46D]">●</span> <span className="text-[#93B5D6]">◆</span> 공동 선택</span>;
  const player = P_STYLE[slot.pickedBy];
  return <span style={{ color: player.text }}>{player.symbol} 선택</span>;
}

function ResultLabel({ slot, names, finished, next }: {
  slot: SeriesSlot; names: Names; finished: boolean; next: boolean;
}) {
  if (slot.winner) return <><ColorName role={slot.winner} names={names} /> 승</>;
  if (finished) return <>미진행</>;
  if (slot.draws) return <>무승부 · 재경기</>;
  return next ? <>다음 경기</> : <>대기</>;
}

function dealer(s: SeriesPublicView, names: Names) {
  if (s.counting) return '두 사람의 선택을 공개합니다.';
  if (s.phase === 'draft-ban') return '각자 휴대폰에서 제외할 종목을 하나씩 선택하세요.';
  if (s.phase === 'ban-reveal') return s.revealedBans?.p1 === s.revealedBans?.p2
    ? '같은 종목을 제외했습니다. 다섯 종목이 남았습니다.' : '두 종목을 제외했습니다. 네 종목이 남았습니다.';
  if (s.phase === 'draft-pick') return '각자 가장 자신 있는 종목을 선택하세요. 같은 종목을 고르면 1세트에서 맞붙습니다.';
  if (s.phase === 'lineup-reveal') return '1세트 종목이 결정되었습니다. 휴대폰에서 경기를 시작하십시오.';
  if (s.seriesWinner) return s.bonus
    ? `${names[s.seriesWinner]}님 우승 · 세트 2 + 우승 보너스 ${s.bonus} = 총 ${finalEarnings(s,s.seriesWinner)}피스`
    : `${names[s.seriesWinner]}님이 먼저 두 세트를 가져가며 우승했습니다.`;
  if (isReplay(s)) return '무승부입니다. 승수는 그대로 유지하고 같은 종목으로 다시 겨룹니다.';
  if (s.wins.p1 === s.wins.p2) return '현재 스코어 1 대 1, 매치 포인트입니다. 추첨으로 정한 마지막 종목에서 승부가 갈립니다.';
  return `${names[s.wins.p1 ? 'p1' : 'p2']}님의 매치 포인트입니다. 한 세트를 더 따내면 우승합니다.`;
}

function Countdown({ deadline, sound }: { deadline: number; sound: SoundEffects }) {
  const read = () => Math.min(3, Math.max(1, Math.ceil((deadline - Date.now()) / 1000)));
  const [n, setN] = useState(read);
  const audio = useRef(sound);
  audio.current = sound;
  useEffect(() => {
    const id = window.setInterval(() => setN(read()), 80);
    return () => window.clearInterval(id);
  }, [deadline]);
  useEffect(() => { audio.current.heartbeatTick(n); }, [n]);
  return (
    <div className="final-count" role="status">
      <strong className="hdp-count-pop font-display" key={n}>{n}</strong>
    </div>
  );
}

function DraftTiles({ s }: { s: SeriesPublicView }) {
  return (
    <div className="final-grid">
      {SERIES_GAMES.map((gameId, i) => {
        const bannedBy = players.filter(r => s.revealedBans?.[r] === gameId);
        return (
          <ChamferBox key={gameId} border={bannedBy.length ? '#D13838' : '#9D7A40'}
            className={bannedBy.length ? 'final-banned' : ''} innerClassName="final-tile">
            <span className="final-number font-display">0{i + 1}</span>
            <SeriesEmblem gameId={gameId} className="final-icon" />
            <strong className="font-kr-display">{title(gameId)}</strong>
            {bannedBy.length ? <div className="final-seal">{bannedBy.map(r => P_STYLE[r].symbol + ' 제외').join('　')}</div>
              : <span>{GAME_HOOKS[gameId]}</span>}
          </ChamferBox>
        );
      })}
    </div>
  );
}

function Lineup({ s, names }: { s: SeriesPublicView; names: Names }) {
  const opening = s.phase === 'lineup-reveal';
  return (
    <div className="final-grid">
      {s.lineup.map((slot, i) => {
        const next = !s.seriesWinner && i === s.currentSetIndex;
        return (
          <ChamferBox key={slot.gameId} className={opening ? 'final-flip' : ''}
            border={slot.winner ? P_STYLE[slot.winner].text : next ? '#EAC46D' : '#80643C'}
            style={{ animationDelay: `${i * 410}ms` }} innerClassName="final-tile final-slot">
            <span className="final-origin"><Source slot={slot} /></span>
            <span className="font-kr-display">{i + 1}세트</span>
            <SeriesEmblem gameId={slot.gameId} className="final-icon" />
            <strong className="font-kr-display">{title(slot.gameId)}</strong>
            <div className="final-set-caption">
              {opening ? GAME_HOOKS[slot.gameId] :
                <ResultLabel slot={slot} names={names} finished={!!s.seriesWinner} next={next} />}
            </div>
            <small>{slot.winner ? slot.summary : slot.gameId === 'card-janggi' ? '단판 승부' : null}</small>
          </ChamferBox>
        );
      })}
    </div>
  );
}

export function SeriesDisplay({ s, names, paused, sound, profiles }: {
  profiles?: SeriesHostState['profiles'];
  s: SeriesPublicView; names: Names; paused: boolean; sound: SoundEffects;
}) {
  const [season, setSeason] = useState<Record<PlayerRole, number> | null>(null);
  const played = useRef('');
  const moment = lastMoment(s);
  const draft = isDraft(s);
  const ban = isBan(s);
  const submitted = ban ? s.banSubmitted : s.pickSubmitted;
  const champion = s.seriesWinner;
  const last = s.lineup[s.currentSetIndex - 1];
  const count = Number(submitted.p1) + Number(submitted.p2);
  const previous = useRef({ count, ban, id:s.id });
  useEffect(() => {
    const prev = previous.current;
    if (prev.id === s.id && prev.ban === ban && count > prev.count) sound.lockAction();
    previous.current = { count, ban, id:s.id };
  }, [count, ban, sound, s.id]);
  useEffect(() => {
    const key = s.id + s.phase + s.counting;
    if (played.current === key) return;
    played.current = key;
    if (champion) {
      try { setSeason(recordFinal(window.localStorage, s, names, profiles)); } catch { setSeason(null); }
      celebrateOnce(s.id, () => {
        fireConfetti(champion, false);
        sound.gameVictory();
      });
    } else if (s.phase === 'set-result' && !isReplay(s)) sound.roundWin();
    else if (!s.counting && (s.phase === 'ban-reveal' || s.phase === 'lineup-reveal')) sound.dramaticReveal();
  }, [s, names, sound, champion, profiles]);

  return (
    <section className="final-stage" data-testid="series-display" data-phase={s.phase}>
      <header className="final-head">
        {players.map(r => (
          <div key={r} className="final-plate" style={{ color: P_STYLE[r].text }}>
            <img alt="" src={r === 'p1' ? PIECE_IMG.gold : PIECE_IMG.blue} />
            <div className="min-w-0">
              <div className="truncate font-kr-display font-black">{names[r]}</div>
              <span>{draft ? submitted[r] ? '잠금 완료' : '선택 중' : `${s.wins[r]}승`}</span>
            </div>
          </div>
        ))}
        <div className="final-heading">
          <p className="font-display">{draft ? 'FINAL  /  DRAFT' : champion ? 'CHAMPION' : 'BEST OF THREE'}</p>
          <h1 className="font-kr-display font-black">
            {draft ? ban ? '1단계 · 비밀 밴' : '2단계 · 비밀 픽'
              : champion ? <><Trophy className="inline-block" size="1em" /> <ColorName role={champion} names={names} /> 우승</>
              : s.phase === 'lineup-reveal' ? '결승전 대진표'
              : isReplay(s) ? `${s.currentSetIndex + 1}세트 무승부`
              : <>{s.currentSetIndex}세트 · {last?.winner && <ColorName role={last.winner} names={names} />} 승</>}
          </h1>
          {!draft && <Score s={s} />}
        </div>
      </header>
      {draft ? <DraftTiles s={s} /> : moment ? (
        <div className="final-recap">
          <Lineup s={s} names={names} />
          <DecisiveMomentCard moment={moment} names={names} tv />
        </div>
      ) : <Lineup s={s} names={names} />}
      <footer>
        <p>{paused ? '연결을 기다리고 있습니다. 원래 브라우저에서 이어서 진행하세요.' : dealer(s, names)}</p>
        {champion && <small>{season ? `이 TV 브라우저의 시즌 전적　● ${season.p1}승　·　◆ ${season.p2}승` : '이 기기에서 전적을 저장할 수 없습니다.'}</small>}
      </footer>
      {s.counting && s.deadline && <Countdown deadline={s.deadline} sound={sound} />}
    </section>
  );
}

export function SeriesPhone({ s, mine, role, names, paused, send }: {
  s: SeriesPublicView; mine: SeriesPrivateView; role: PlayerRole; names: Names;
  paused: boolean; send: (action: SeriesAction) => void;
}) {
  const [choice, setChoice] = useState<GameId | null>(null);
  const ban = isBan(s);
  const chosen = ban ? mine.myBan : mine.myPick;
  const label = ban ? '비밀 밴' : '비밀 픽';
  const color = ban ? '#D13838' : P_STYLE[role].text;
  const champion = s.seriesWinner;
  const next = s.currentSetIndex + 1;
  const moment = lastMoment(s);
  const draft = isDraft(s);
  return (
    <section className="flex flex-col gap-3 pb-24 sm:pb-4" data-testid="series-phone" data-phase={s.phase}>
      {paused && <p className="text-center text-sm text-[#EAC46D]" role="status">TV와 두 사람이 다시 연결되면 이어서 진행해요.</p>}
      <div aria-live="polite">
        <p className="text-xs tracking-wider text-[#EAC46D]">결승전 · 3판 2선승</p>
        <h2 className="mt-1 font-kr-display text-2xl font-black text-[#F6EEDC]">
          {s.counting ? '잠시 후 TV에서 공개합니다' : draft ? s.phase === 'ban-reveal' ? '제외 종목 공개' : label
            : champion ? <><Crown className="inline" /> <ColorName role={champion} names={names} /> 우승</>
            : isReplay(s) ? `${next}세트 무승부` : s.phase === 'lineup-reveal' ? '결승전 대진표' : `${next - 1}세트 결과`}
        </h2>
        {!draft && <div className="my-1 text-2xl"><Score s={s} /></div>}
        <p className="mt-1 text-sm leading-relaxed break-keep text-[#D9CFBB]">
          {s.counting ? '두 사람의 선택을 잠갔어요.' : s.phase === 'ban-reveal' ? dealer(s, names)
            : draft ? chosen ? '상대가 확정하면 함께 공개돼요.'
              : ban ? '결승전에서 빼고 싶은 종목을 하나 고르세요.'
              : '가장 자신 있는 종목을 고르세요. 같은 종목을 고르면 1세트에서 만나요.'
            : dealer(s, names)}
        </p>
      </div>
      {draft ? (
        s.phase === 'ban-reveal' && s.revealedBans ? (
          <div className="space-y-3 border border-[#D13838] bg-[#241415] p-4">
            {players.map(r => <p key={r}><ColorName role={r} names={names} /> · {title(s.revealedBans![r])} 제외</p>)}
          </div>
        ) : chosen || s.counting ? (
          <div className="flex flex-col items-center gap-2 border border-[#A98444] bg-[#16120E] p-6 text-[#EAC46D]">
            <LockKeyhole /><b>{label} 잠금 완료</b>
            {chosen && <p className="font-kr-display text-lg text-[#F6EEDC]">{title(chosen)}</p>}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {SERIES_GAMES.map(id => {
                const excluded = !ban && !mine.availableForPick.includes(id);
                return (
                  <button key={id} type="button" data-testid={`draft-${id}`} disabled={paused || excluded}
                    aria-pressed={choice === id} onClick={() => setChoice(id)}
                    className="flex min-h-[88px] flex-col items-center justify-center gap-0.5 border border-white/15 bg-[#171411] px-1 py-2 text-[#F6EEDC] disabled:opacity-50"
                    style={choice === id ? { borderColor: color, background: color + '20', boxShadow: `inset 0 0 0 1px ${color}` } : undefined}>
                    <SeriesEmblem gameId={id} className="h-8 w-8" />
                    <strong className="text-sm">{title(id)}</strong>
                    <span className={excluded ? 'text-xs text-[#FF9292]' : 'text-xs text-[#C9BDA5]'}>{excluded ? '제외됨' : GAME_HOOKS[id]}</span>
                  </button>
                );
              })}
            </div>
            <HoldToConfirmButton key={choice} variant={ban ? 'red' : role === 'p1' ? 'gold' : 'steel'}
              disabled={!choice || paused || !mine.canAct} holdDurationMs={600}
              onConfirm={() => choice && !paused && send({ type: 'SERIES', command: ban ? 'SUBMIT_BAN' : 'SUBMIT_PICK', gameId: choice, profile: ban ? seasonProfile() : undefined })}>
              {choice ? title(choice) + ' · ' : ''}{label} 확정
            </HoldToConfirmButton>
            {ban && !s.banSubmitted.p1 && !s.banSubmitted.p2 &&
              <button className="min-h-11 text-sm text-[#C9BDA5]" type="button" disabled={paused}
                onClick={() => send({ type: 'SERIES', command: 'LOBBY' })}>대기실로 돌아가기</button>}
          </>
        )
      ) : (
        <>
          {moment && <DecisiveMomentCard moment={moment} names={names} />}
          {!champion && <RoundGuide id={s.lineup[s.currentSetIndex].gameId} />}
          {champion && <p className="text-sm text-[#EAC46D]">이번 결승전 획득　● +{finalEarnings(s, 'p1')}피스　◆ +{finalEarnings(s, 'p2')}피스</p>}
          <button type="button" className="final-start font-kr-display" disabled={paused || s.deadline !== null || !mine.canAct}
            onClick={() => send({ type: 'SERIES', command: champion ? 'RESET' : 'START_SET' })}>
            {champion ? '새 결승전 시작' : isReplay(s) ? '동일 세트 재경기' : `${next}세트 시작`}
          </button>
          {champion && <button className="min-h-12 border border-[#A98444] text-[#F5DC93]" type="button" disabled={paused}
            onClick={() => send({ type: 'SERIES', command: 'LOBBY' })}>대기실로 돌아가기</button>}
          {s.lineup.map((slot, i) => (
            <div key={slot.gameId} className="flex items-center gap-3 border border-[#A98444]/60 bg-[#171411] p-3 text-[#F6EEDC]">
              <SeriesEmblem gameId={slot.gameId} className="h-11 w-11 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-[#C9BDA5]">{i + 1}세트　<Source slot={slot} /></p>
                <strong className="font-kr-display text-lg">{title(slot.gameId)}{slot.gameId === 'card-janggi' && ' · 단판'}</strong>
                {s.phase !== 'lineup-reveal' && <p className="text-sm">
                  <ResultLabel slot={slot} names={names} finished={!!champion} next={s.currentSetIndex === i} />
                </p>}
                {slot.winner && <p className="text-xs text-[#C9BDA5]">{slot.summary}</p>}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
