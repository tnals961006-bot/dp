import {move,match} from './evaluate'
import type {Mode,Round} from './types'

export function replay(r:Round,mode:Mode,attempt:boolean){
  const path=attempt?r.moves:r.solution
  const boards=[r.start]
  for(const m of path)boards.push(move(boards[boards.length-1],m))
  const hits=boards.map(b=>match(b,r,mode))
  return {path,boards,hits}
}
