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
// A linear reading must be a valid conventional expression even before each reduction.
export function expression(a:string[],mode:Mode){
  if(mode==='priority')return a.join(' ')
  let text=a[0], sum=false
  for(const token of a.slice(1)){
    if(token[0]==='×'&&sum)text='('+text+')'
    text+=' '+token
    sum=token[0]!=='×'
  }
  return text
}
export function steps(c:string[],mode:Mode){
  if(!isValidTower(c))return []
  const a=c.slice(), out=[expression(a,mode)]
  while(a.length>1){
    const j=mode==='linear'?-1:a.findIndex(x=>x[0]==='×')
    const i=j<1?1:j, left=a[i-1], right=a[i],op=right[0],v=+right.slice(1)
    if(i===1){
      const x=Number(left),res=op==='×'?x*v:op==='+'?x+v:x-v
      a.splice(0,2,String(res))
    }else a.splice(i-1,2,left[0]+(Number(left.slice(1))*v))
    out.push(expression(a,mode))
  }
  return out
}
export function move(b:Towers,m:Move):Towers{
  const {from,to,count,flip}=m
  if(!Number.isInteger(from)||!Number.isInteger(to)||typeof flip!=='boolean'||!b[from]||!b[to]||!Number.isInteger(count)||count<1||count>b[from].length||(!flip&&from===to))throw Error('이동할 묶음을 확인하세요.')
  const out=b.slice() as Towers,chunk=b[from].slice(0,count)
  out[from]=b[from].slice(count)
  out[to]=(flip?chunk.reverse():chunk).concat(out[to])
  return out
}
export const match=(b:Towers,p:{target:number;height:number},mode:Mode)=>b.findIndex(c=>c.length===p.height&&evaluateTower(c,mode)===p.target)
export function describe(m:Move){
  const src='ABCD'[m.from]+' 탑 위 '+m.count+'개'
  if(m.from===m.to)return src+' 제자리에서 뒤집기'
  return src+(m.flip?'를 뒤집어 ':'를 ')+'ABCD'[m.to]+' 탑에 놓기'
}
export function printMath(expr:string){
  return expr.replace(/([+×−])(?=\d)/g,'$1 ').replace(/-/g,'−')
}

// Give feedback only after judgment. Emphasize any tower that got the value but not the height.
export function feedback(board:Towers,p:{height:number;target:number},mode:Mode){
  const vs=board.map(c=>evaluateTower(c,mode))
  const win=match(board,p,mode)
  if(win>=0)return 'ABCD'[win]+' 탑 · '+printMath(expression(board[win],mode))+' = '+p.target
  const same=vs.indexOf(p.target)
  if(same>=0)return 'ABCD'[same]+' 탑의 값은 '+p.target+'이지만 '+board[same].length+'층이에요. 목표는 '+p.height+'층이에요.'
  const tall=board.map((c,i)=>c.length===p.height?i:-1).filter(i=>i>=0)
  if(!tall.length)return '정확히 '+p.height+'층인 탑이 없어요. 각 탑 아래에서 층수를 확인하세요.'
  const valid=tall.filter(i=>vs[i]!==null)
  if(valid.length)return valid.map(i=>'ABCD'[i]+' 탑은 '+vs[i]).join(', ')+' · 목표 수는 '+p.target+'이에요.'
  const idx=tall.find(i=>/^\d/.test(board[i][0]))
  return idx===undefined?p.height+'층 탑의 맨 위에 기호가 있어요. 숫자 블록으로 시작해야 해요.'
    :'ABCD'[idx]+' 탑에 숫자 블록이 두 개 이상 있어요. 맨 위에만 한 개 놓으세요.'
}
