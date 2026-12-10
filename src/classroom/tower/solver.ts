import {columns,type Mode,type Move,type Towers,type Problem,type Column} from './types'
import {move,evaluateTower} from './evaluate'
export const key=(h:number,t:number)=>h*1000+t
// Canonicalize only the search frontier. Keep real column numbers on every solution.
export function solve(board:Towers,mode:Mode='priority',maxDepth=3,rng:()=>number=Math.random){
  const found=new Map<number,Problem>(),seen=new Set<string>()
  const check=(c:string[],col:Column,path:Move[],last?:Move)=>{
    if(c.length<2||c.length>5||c[0].length!==1)return
    const target=evaluateTower(c,mode)
    if(target===null||target<1||target>120)return
    const id=key(c.length,target)
    if(!found.has(id)){
      const solution=last?[...path,last]:path
      found.set(id,{target,height:c.length,col,solution,minMoves:solution.length})
    }
  }
  columns.forEach(i=>check(board[i],i,[]))
  let layer:{b:Towers;path:Move[]}[]=[{b:board,path:[]}]
  const depth=Math.min(3,maxDepth)
  for(let d=1;d<=depth;d++){
    const next:typeof layer=[]
    for(const {b,path} of layer)for(const from of columns){
      for(let count=1;count<=b[from].length;count++){
        const rest=b[from].slice(count)
        for(const flip of count===1?[false]:[false,true]){
          const piece=b[from].slice(0,count);if(flip)piece.reverse()
          for(const to of columns){
            if(from===to&&!flip)continue
            const dest=to===from?rest:b[to]
            if(d===depth && (count+dest.length>5||piece[0].length!==1) && (rest.length<2||rest.length>5||rest[0].length!==1||from===to))continue
            const m={from,count,flip,to},top=piece.concat(dest)
            if(d<depth){
              const out=b.slice() as Towers;out[from]=rest;out[to]=top
              const sig=out.map(x=>x.join(',')).sort().join('|')
              if(seen.has(sig))continue
              seen.add(sig);next.push({b:out,path:[...path,m]})
            }
            if(from!==to)check(rest,from,path,m)
            check(top,to,path,m)
          }
        }
      }
    }
    layer=next
  }
  // All shorter results, including zero-move results, are already known.
  if(maxDepth===4)for(let n=0;n<5500;n++){
    let b=board;const path:Move[]=[]
    for(let d=0;d<4;d++){
      const nonempty=columns.filter(i=>b[i].length)
      const from=nonempty[Math.floor(rng()*nonempty.length)]
      const count=1+Math.floor(rng()*b[from].length)
      let to=columns[Math.floor(rng()*4)]
      if(from===to&&count===1)to=columns[(from+1)%4]
      const m={from,count,to,flip:from===to||count>1&&rng()<.5}
      path.push(m);b=move(b,m)
    }
    columns.forEach(i=>check(b[i],i,path))
  }
  return [...found.values()]
}
