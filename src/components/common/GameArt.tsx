import { useId } from 'react';
import type { GameId } from '../../games/types';

/** 작은 화면에서도 모양만으로 종목을 구별할 수 있는 게임 소품들. */
export function GameArt({ id, className = '' }: { id: GameId; className?: string }) {
  const key = useId().replace(/[^a-z0-9]/gi, '');
  const paint = (name: string) => `url(#${key}${name})`;
  const metals = {
    gold: ['#fff6c8', '#ce9142', '#78441e'],
    ice: ['#f5fdff', '#80b5ef', '#244476'],
    dark: ['#657389', '#212939', '#070d1b'],
    pearl: ['#ffffff', '#e1e2ed', '#7f8799'],
    red: ['#ffdfaa', '#ea6269', '#711f34'],
  };
  const tile = (x: number, y: number, text: string, finish: string, n: number) => (
    <g key={n} transform={`translate(${x} ${y})`}>
      <rect width="36" height="40" y="4" rx="4" fill="#090f1c" stroke={paint(finish)} />
      <rect width="36" height="40" rx="4" fill={paint(finish)} stroke="#fffbec" strokeOpacity=".55" />
      <text x="18" y="29" fontSize="26" fill="#0c1624" fontWeight="800" textAnchor="middle">{text}</text>
    </g>
  );
  const board = (
    <g transform="translate(107 67) scale(1 .7) rotate(-32)">
      <rect x="-69" y="-60" width="138" height="138" rx="5" fill="#112139" stroke={paint('gold')} strokeWidth="2"/>
      <rect x="-69" y="-69" width="138" height="138" rx="5" fill={paint('dark')} stroke={paint('gold')} strokeWidth="3"/>
      {Array.from({length: 7}, (_,i) => -57 + i * 19).map(x =>
        <path key={x} d={`M${x} -57v114M-57 ${x}h114`} fill="none" stroke="#fae6ac" opacity=".52" />)}
      {id === 'wall-baduk' ? <>
        <path d="M-38 -38h38v57h38" stroke="#684124" strokeWidth="8" fill="none"/>
        <path d="M-38 -47h38v57h38" stroke={paint('gold')} strokeWidth="6" fill="none"/>
        <path d="M-38 -48h39m0 57h37" stroke="#fff6bd" strokeWidth="1.6" fill="none"/>
        <rect x="15" y="-30" width="25" height="25" rx="4" fill={paint('ice')} stroke="#d8faff"/>
        <circle cx="-26" cy="12" r="14" fill={paint('gold')} stroke="#fff1bc"/>
      </> : id === 'point-omok' ? <>
        {[[-2,1],[-1,1],[0,1],[1,1],[2,1],[0,0],[1,0],[2,2],[-1,-1]].map(([x,y],i) =>
          <circle key={i} cx={19*x} cy={19*y-4} r="9" fill={paint(i<5?'gold':'ice')} stroke="#e8e5d9" strokeWidth=".7" />)}
        <path d="M-47 15h94" stroke="#fff9bf" strokeWidth="2"/>
      </> : null}
    </g>
  );
  return (
    <svg viewBox="0 0 208 146" className={`game-art ${className}`} aria-hidden="true">
      <defs>
        {Object.entries(metals).map(([name, colors]) =>
          <linearGradient key={name} id={key+name} x2=".78" y2="1">
            {colors.map((c,i) => <stop key={i} offset={i*.5} stopColor={c}/>)}
          </linearGradient>)}
      </defs>
      {id === 'gradation' && <g transform="rotate(-12 105 70)">
        {['dark','dark','ice','pearl','ice','dark','dark'].map((color,i) =>
          <g key={i} transform={`translate(${14+26*i} ${24+Math.abs(i-3)*4})`}>
            <rect width="21" height="88" rx="5" fill={paint(color)} stroke={paint('pearl')}/>
            <rect x="1.5" y="3" width="18" height="78" rx="4" fill={['#080a11','#4b5360','#a0a5ab','#fffcec','#a0a5ab','#4b5360','#080a11'][i]} opacity=".7"/>
            <path d="M4 9v64" stroke="white" opacity=".35" strokeWidth="2"/>
            <path d="M0 5h21m-21 76h21" stroke={paint('gold')} strokeWidth="4"/>
          </g>)}
      </g>}
      {id === 'hit-stay' && [-25,-4,18].map((angle,i) =>
        <g key={i} transform={`translate(${37+i*36} ${19+i*4}) rotate(${angle} 30 88)`}>
          <rect width="65" height="96" rx="6" fill={paint(i===2?'pearl':'dark')} stroke={paint('gold')} strokeWidth="2"/>
          <rect x="5" y="5" width="55" height="86" rx="3" fill="none" stroke={i===2?'#773442':'#d7ac69'} />
          <text x="10" y="23" fontSize="18" fontWeight="bold" fill={i===2?'#842839':'#f6d88f'}>{[2,3,5][i]}</text>
          <path d="M32 25l16 24-16 24-16-24zM20 49h24" fill={paint(i===2?'red':'gold')} stroke={i===2?'#8f293f':'#d7ac69'}/>
        </g>)}
      {id === 'formula-light' && <g transform="rotate(-13 105 70)">
        {['2','×','3'].map((s,i)=>tile(37+i*42,22,s,['ice','gold','ice'][i],i))}
        {['=','6'].map((s,i)=>tile(66+i*42,72,s,['red','pearl'][i],i))}
      </g>}
      {(id === 'wall-baduk' || id === 'point-omok' || id === 'card-janggi') && board}
      {id === 'card-janggi' && <g transform="rotate(12 110 70)">
        <polygon points="104,11 145,28 162,70 146,110 104,127 63,110 46,70 63,28" fill={paint('gold')} stroke="#ffe6a4" strokeWidth="2"/>
        <circle cx="104" cy="67" r="48" fill={paint('dark')} stroke="#fdd78c" strokeWidth="2"/>
        <circle cx="104" cy="67" r="42" fill="none" stroke="#bc9351" />
        <text x="104" y="87" textAnchor="middle" fontSize="57" fontFamily="serif" fontWeight="900" fill={paint('gold')}>王</text>
      </g>}
    </svg>
  );
}
