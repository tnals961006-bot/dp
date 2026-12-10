import type {Mode,Towers,Move} from './types'
export function isValidTower(c:string[]){
  return /^[0-9]+$/.test(c[0])&&c.slice(1).every(x=>/^[+×−-]\d+$/.test(x))
}
export const toExpression=(c:string[])=>c.join('')
export function evaluateTower(c:string[],mode:Mode='priority'){
  if(!isValidTower(c))return null
  let total=0,part=Number(c[0])
  for(const x of c.slice(1)){
    const n=Number(x.slice(1))
    if(x[0]==='×')part*=n
    else if(mode==='linear')part+=x[0]==='+'?n:-n
    else {total+=part;part=x[0]==='+'?n:-n}
  }
  return total+part
}
export function steps(c:string[],mode:Mode){
  if(!isValidTower(c))return []
  const a=c.slice(), out=[a.join(' ')]
  while(a.length>1){
    const j=mode==='linear'?-1:a.findIndex(x=>x[0]==='×')
    const i=j<1?1:j, left=a[i-1], right=a[i],op=right[0],v=+right.slice(1)
    if(i===1){
      const x=Number(left),res=op==='×'?x*v:op==='+'?x+v:x-v
      a.splice(0,2,String(res))
    }else a.splice(i-1,2,left[0]+(Number(left.slice(1))*v))
    out.push(a.join(' '))
  }
  return out
}
export function move(b:Towers,m:Move):Towers{
  const {from,to,count,flip}=m
  if(!b[from]||!b[to]||!Number.isInteger(count)||count<1||count>b[from].length||(!flip&&from===to))throw Error('이동할 묶음을 확인하세요.')
  const out=b.slice() as Towers,chunk=b[from].slice(0,count)
  out[from]=b[from].slice(count)
  out[to]=(flip?chunk.reverse():chunk).concat(out[to])
  return out
}
export const match=(b:Towers,p:{target:number;height:number},mode:Mode)=>b.findIndex(c=>c.length===p.height&&evaluateTower(c,mode)===p.target)
export const describe=(m:Move)=>'ABCD'[m.from]+' 위 '+m.count+'개'+(m.from===m.to?' 제자리 뒤집기':(m.flip?' 뒤집어 ':' ')+ 'ABCD'[m.to]+'에 놓기')
