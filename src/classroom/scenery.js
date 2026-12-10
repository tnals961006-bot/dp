/* An original pixel landscape, drawn at a fixed virtual resolution. */
export function drawSky(){
  const canvas=document.querySelector('#sky');if(!canvas)return;
  let seed=971;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  const W=canvas.width=Math.max(250,Math.min(1000,Math.round(280*canvas.clientWidth/Math.max(1,canvas.clientHeight)))),H=canvas.height=280;
  const ctx=canvas.getContext('2d');
  function rect(color,x,y,w,h){
    ctx.fillStyle=color;ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
  }
  function blob(c,x,y,rx,ry){
    for(let j=-ry;j<=ry;j++){
      let dx=Math.round(rx*Math.sqrt(1-(j/ry)**2));rect(c,x-dx,y+j,2*dx+1,1)
    }
  }
  function gradient(colors,y=0,h=H){
    const g=ctx.createLinearGradient(0,y,0,y+h);
    colors.forEach(([t,c])=>g.addColorStop(t,c));rect(g,0,y,W,h)
  }
  gradient([[0,'#101739'],[.2,'#24265d'],[.42,'#4b438f'],[.59,'#9060b1'],[.73,'#ed9195'],[.85,'#f8b673'],[1,'#6a548d']]);
  function glow(x,y,r,c){
    let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'transparent');rect(g,x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<W*.65;i++){
    const x=rand()*W,y=rand()*164;
    const c=chooseColor(['#b8b7ff','#e2d9ff','#f8e8ff','#858ad1','#777bce']);
    ctx.globalAlpha=.45+rand()*.55;
    rect(c,x,y,1,1);
    if(i%21===0){
      const t=i%3?1:2;
      glow(x,y,6,'#bbbaff66');rect('#fff6ca',x-t,y,1+2*t,1);rect('#fff6ca',x,y-t,1,1+2*t)
    }
  }
  ctx.globalAlpha=1;
  function chooseColor(colors){return colors[Math.floor(rand()*colors.length)]}
  const mx=Math.floor(.112*W),my=47;
  glow(mx,my,61,'#9483ef77');glow(mx,my,28,'#fbdda977');
  for(let y=-15;y<=15;y++)for(let x=-15;x<=15;x++)if(y*y+x*x<221&&(y+6)**2+(x-7)**2>194)
    rect(x*x+y*y>184?'#ffce82':'#fff2ba',mx+x,my+y,1,1);
  for(const [dx,dy,s] of [[-17,-19,1],[17,3,2],[-20,10,1],[6,-8,1]]){
    rect('#ffe7ac',mx+dx-s,my+dy,2*s+1,1);rect('#ffe7ac',mx+dx,my+dy-s,1,2*s+1)
  }
  for(const [x,y] of [[.24,78],[.74,63],[.95,28]]){
    for(let j=0;j<11;j++){ctx.globalAlpha=1-j*.085;rect('#b6c7ff',x*W+j*2,y-j,3,1)}
    ctx.globalAlpha=1;rect('#fff0d0',x*W,y,2,2)
  }
  // Paper-thin streaks and banks of light on the horizon
  function cloud(x,y,w,h,palette){
    const bumps=Array.from({length:12},()=>[rand(),rand()*.65+.28,rand()*.18+.05]);
    for(let i=0;i<w;i++){
      let top=0;
      for(const [pos,size,r] of bumps){
        const j=(i/w-pos)/r;
        if(Math.abs(j)<1)top=Math.max(top,size*Math.sqrt(1-j*j));
      }
      const v=Math.round(Math.sin(i/w*Math.PI)**.56*top*h/2)*2;
      if(v>0){
        rect(palette[0],x+i,y-v,1,v);
        if(v>2)rect(palette[1],x+i,y-v+2,1,v-2);
        if(v>6)rect(palette[2],x+i,y-v+6,1,v-6)
      }
    }
    for(let j=0;j<6;j++)rect(palette[j%3],x+rand()*w*.89,y+rand()*5,w*.05+rand()*w*.2,1)
  }
  ctx.globalAlpha=.55;
  cloud(-25,79,W*.26,13,['#6261a3','#48488b','#3d3e82']);
  cloud(W*.69,69,W*.35,16,['#6261a3','#474387','#383a78']);
  ctx.globalAlpha=.84;
  for(let i=0;i<16;i++){
    const y=110+rand()*82;
    cloud(rand()*(W+100)-100,y,30+rand()*88,6+rand()*13,y>149?['#f6aba9','#d880ab','#bd74ac']:['#a074bb','#825da7','#67539e'])
  }
  ctx.globalAlpha=1;
  // Ridges are layered from back to front.
  function ridge(y,amp,freq,c,shade,light){
    let noise=0;
    const points=[];
    for(let x=0;x<W;x++){
      noise=0.87*noise+(rand()-.5)*3;
      const v=y+Math.sin(x/freq)*amp+Math.sin(x/(freq*.38))*amp*.36+noise;
      points.push(Math.round(v));
      rect(c,x,v,1,H-v);
      if(light&&x>0&&v>points[x-1])rect(light,x,v,1,rand()*4+1)
    }
    if(shade)for(let x=2;x<W;x++){
      if(points[x-1]<points[x-2])rect(shade,x,points[x]+2,1,rand()*11)
    }
  }
  ridge(187,12,18,'#9667a3','#885a9d','#f5a7a6');
  ridge(203,17,27,'#625095','#5c4a8e','#a66da6');
  function spire(x,b,w,h,flag){
    const y=b-h, r=Math.floor(w/2);
    rect('#302858',x-r,y,w,h);rect('#574578',x-r,y,Math.ceil(w*.34),h);
    rect('#946395',x-r,y,1,h);
    rect('#211e4a',x-r-1,y+1,w+2,2);
    for(let j=0;j<r+2;j++){
      rect('#261f51',x-r-1+j,y-2*j-1,w+2-2*j,2);
      rect('#635293',x-r-1+j,y-2*j-1,Math.max(1,r-j-1),2)
    }
    const tip=y-(r+2)*2;
    rect('#332958',x,tip-5,1,7);
    if(flag){rect('#fdad7c',x+1,tip-5,7,2);rect('#d66b78',x+1,tip-3,5,1);rect('#ffd280',x,tip-6,1,1)}
    for(let j=5;j<h-3;j+=6)for(let i=-r+2;i<r;i+=3){
      if(rand()>.43){rect('#ffc68e',x+i,y+j,1,2);glow(x+i,y+j,3,'#ffbc7c55')}
    }
  }
  function island(x,y,r,h){
    for(let k=-r;k<=r;k++){
      const len=Math.round((1-Math.abs(k)/r)*(h*.5+h*rand()*.5)+2);
      rect(chooseColor(['#282557','#383062','#413168']),x+k,y,1,len);
      rect('#60417c',x+k,y,1,3+rand()*3);
      rect('#98709d',x+k,y,1,1);
      if(k%5===0)rect('#3c3169',x+k,y+len+4,1,2)
    }
    for(const k of [-r*.6,r*.45]){
      const g=ctx.createLinearGradient(0,y,0,y+h*1.9);g.addColorStop(0,'#a4c9fa');g.addColorStop(1,'transparent');
      rect(g,x+k,y,2,h*1.9);rect(g,x+k+3,y+3,1,h*1.33)
    }
  }
  const castle=Math.round(W*.912);
  glow(castle,113,60,'#dda5ff66');
  spire(castle-17,137,7,18,false);spire(castle+12,137,9,29,false);
  spire(castle,137,13,42,true);spire(castle-8,137,9,24,false);
  spire(castle+5,137,7,17,false);spire(castle+20,137,5,14,false);
  island(castle,136,27,38);island(W*.787,105,9,13);
  island(W*.067,151,19,23);
  function pine(x,y,h,c){
    rect(c,x,y-h,1,h);
    for(let j=1;j<h-2;j++){
      const w=Math.floor(j*.22*(.6+.15*(j%4)));
      rect(c,x-w,y-h+j,2*w+1,1)
    }
  }
  for(let i=-12;i<=12;i+=4)pine(W*.067+i,151,4+rand()*14,'#46376d');
  ridge(230,17,32,'#35326c','#29275d','#74538c');
  for(let x=0;x<W;x+=4){
    const y=237+4*Math.sin(x/26)-22*Math.abs(x/W-.5)*2;
    rect('#272653',x,y,5,80);pine(x,y+2,4+rand()*21,'#272653')
  }
  for(let x=0;x<W;x+=6){
    const v=Math.pow(Math.abs(x/W-.5)*2,6), y=253-30*v;
    rect('#121938',x,y,7,75);pine(x,y+6,8+rand()*19+v*(15+rand()*53),'#121938')
  }
  for(let i=0;i<55;i++){
    const x=rand()*W,y=185+rand()*73;
    glow(x,y,4,'#ffbf6077');rect('#ffdb78',x,y,1,1)
  }
  gradient([[0,'#10142b00'],[1,'#10152e']],236,44)
}
