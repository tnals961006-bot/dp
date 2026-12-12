export type Kind = 'num'|'+'|'−'|'×'
export type Block = { id:string; kind:Kind; value:number }
export type Column = 0|1|2|3
export const columns=[0,1,2,3] as const
export type Towers = [string[],string[],string[],string[]]
export type Mode = 'priority'|'linear'
export type Difficulty = 'easy'|'normal'|'full'
export type Move = {from:Column;to:Column;count:number;flip:boolean}
export interface Team {id:number;name:string;color:string;size:number;score:number;nextRep:number}
export interface Declaration {teamId:number;moves:number;at:number;thinkLeft?:number}
export interface Settings {lesson?:boolean;teams:Team[];difficulty:Difficulty;mode:Mode;think:number;undercut:number;challenge:number;points:number;rounds:number;values:boolean}
export type Phase='setup'|'practice'|'reveal'|'think'|'undercut'|'ready'|'challenge'|'judge'|'explain'|'final'
export interface Problem {target:number;height:number;minMoves:number;solution:Move[];col:Column}
export interface Round extends Problem {bonus?:number[];no:number;start:Towers;declarations:Declaration[];moves:Move[];rep?:number;result?:'success'|'fail'|'void';delta:number;reason:string}
export interface GameState {settings:Settings;phase:Phase;teams:Team[];round:Round;board:Towers;log:Round[];plan?:number;left:number;paused:boolean}
export type Action =
 | {type:'START';settings:Settings;board:Towers;problem:Problem}
 | {type:'NEXT_ROUND';problem:Problem;board?:Towers}
 | {type:'DECLARE';teamId:number;moves:number;at:number;thinkLeft?:number}
 | {type:'BONUS';teamId:number}
 | {type:'MOVE';move:Move}
 | {type:'ADJUST_SCORE';teamId:number;delta:number}
 | {type:'TICK';elapsed:number}
 | {type:'REVEAL'|'CLOSE_DECLARE'|'BEGIN'|'GIVE_UP'|'TIMEOUT'|'VOID'|'TEACHER_UNDO'|'EXPLAIN'|'FINISH'|'PAUSE'|'MORE'|'PRACTICE_RESET'}
