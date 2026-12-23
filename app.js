(function(){
'use strict';
const H=window.HB, LEV=window.LEVELS;
const $=(s,r)=>(r||document).querySelector(s);
const el=(t,a,h)=>{const e=document.createElement(t);if(a)for(const k in a){if(k==='class')e.className=a[k];else e.setAttribute(k,a[k]);}if(h!==undefined)e.innerHTML=h;return e;};
const COL={B:'#4f8fe0',R:'#e0503f',G:'#5cc060'}, DARK={B:'#27508a',R:'#8a2a20',G:'#2b7a30'};
const store={get(k,d){try{const v=localStorage.getItem('hb_'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('hb_'+k,JSON.stringify(v));}catch(e){}}};
// ---------- sound ----------
let AC=null,muted=store.get('mute',false);
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}return AC;}
function noise(dur,f,vol){const a=ac();if(!a||muted)return;const n=a.createBuffer(1,a.sampleRate*dur,a.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);const s=a.createBufferSource();s.buffer=n;const fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=f;const g=a.createGain();g.gain.value=vol;s.connect(fl);fl.connect(g);g.connect(a.destination);s.start();}
function tone(f,dur,vol,type,t0){const a=ac();if(!a||muted)return;const o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.value=f;const t=a.currentTime+(t0||0);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+dur);}
const snd={chop(){noise(0.12,1400,0.5);tone(110,0.1,0.25,'triangle');},fall(){noise(0.35,600,0.18);},win(){[523,659,784,1047].forEach((f,i)=>tone(f,0.5,0.15,'triangle',i*0.12));},lose(){[330,262,196].forEach((f,i)=>tone(f,0.45,0.15,'sawtooth',i*0.18));},no(){tone(150,0.12,0.15,'square');},ok(){tone(880,0.12,0.12,'sine');tone(1175,0.18,0.1,'sine',0.08);}};
// ---------- drawing ----------
function hash(i,j){let h=(i*374761393+j*668265263)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296;}
function bbox(p){let a=1e9,b=-1e9,c=0;for(const n of p.nodes){a=Math.min(a,n[0]);b=Math.max(b,n[0]);c=Math.max(c,n[1]);}return {x0:a,x1:b,h:c};}
function xform(cv,board,opts){
  const W=cv.width,Hh=cv.height,gap=1.0; const bs=board.map(bbox); let tw=0,mh=1;
  bs.forEach((b,k)=>{tw+=(b.x1-b.x0)+0.7+(k?gap:0);mh=Math.max(mh,b.h);});
  const top=opts&&opts.top||36;
  const s=Math.min((W-50)/Math.max(tw,1),(Hh-top-46)/Math.max(mh,1),opts&&opts.maxs||110);
  let x=(W-tw*s)/2+0.35*s; const gy=Hh-36; const xs=[];
  bs.forEach((b,k)=>{xs.push({ox:x-b.x0*s,s,gy,x0:x-0.4*s,x1:x+(b.x1-b.x0)*s+0.4*s});x+=((b.x1-b.x0)+0.7+gap)*s;});
  return xs;
}
function edgePts(p,e,i){const A=p.nodes[e[0]],B=p.nodes[e[1]];return {A,B};}
function pt(xf,n){return [xf.ox+n[0]*xf.s,xf.gy-n[1]*xf.s];}
function ctrl(a,b,pi,i){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1];const L=Math.hypot(dx,dy)||1;const w=(hash(pi,i)-0.5)*0.22*L;return [mx-dy/L*w,my+dx/L*w];}
function strokeEdge(ctx,a,b,c,col,w,alpha){
  ctx.globalAlpha=alpha===undefined?1:alpha;ctx.lineCap='round';
  ctx.strokeStyle=DARK[col];ctx.lineWidth=w+4;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(c[0],c[1],b[0],b[1]);ctx.stroke();
  ctx.strokeStyle=COL[col];ctx.lineWidth=w;ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=Math.max(1,w*0.25);ctx.beginPath();ctx.moveTo(a[0]-1,a[1]-1);ctx.quadraticCurveTo(c[0]-1,c[1]-1,b[0]-1,b[1]-1);ctx.stroke();ctx.globalAlpha=1;
}
function drawGround(ctx,W,gy){const g=ctx.createLinearGradient(0,gy,0,gy+30);g.addColorStop(0,'#3d2c1a');g.addColorStop(1,'#1a120a');ctx.fillStyle=g;ctx.fillRect(0,gy,W,40);ctx.fillStyle='#4f7a34';ctx.fillRect(0,gy-2,W,5);
  ctx.strokeStyle='#6a9a46';ctx.lineWidth=1.5;for(let x=4;x<W;x+=9){const h=3+hash(x,7)*5;ctx.beginPath();ctx.moveTo(x,gy);ctx.lineTo(x+(hash(x,3)-.5)*4,gy-h);ctx.stroke();}}
// opts: state, hover:[k,i], marks:{ 'k:i':'win'|'lose' }, labels:[], parts, hint:[k,i], side
function drawBoard(cv,board,state,opts){
  opts=opts||{};const ctx=cv.getContext('2d'),W=cv.width,Hh=cv.height;
  const bg=ctx.createLinearGradient(0,0,0,Hh);bg.addColorStop(0,'#1d1a16');bg.addColorStop(1,'#2a241c');ctx.fillStyle=bg;ctx.fillRect(0,0,W,Hh);
  const xf=xform(cv,board,opts);board._xf=xf;const gy=Hh-36;drawGround(ctx,W,gy);
  board.forEach((p,k)=>{
    const f=xf[k],al=state?state[k]:null;
    p.edges.forEach((e,i)=>{ if(al&&!al[i]) return;
      const a=pt(f,p.nodes[e[0]]),b=pt(f,p.nodes[e[1]]),c=ctrl(a,b,k,i);
      const hov=opts.hover&&opts.hover[0]===k&&opts.hover[1]===i;
      const can=opts.side?H.canCut(p,al||p.edges.map(()=>true),i,opts.side):true;
      const w=Math.max(5,Math.min(11,f.s*0.16));
      strokeEdge(ctx,a,b,c,e[2],hov?w+3:w,opts.dim&&!can?0.45:1);
      if(hov){ctx.strokeStyle='rgba(255,230,150,.8)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(c[0],c[1],b[0],b[1]);ctx.stroke();}
      if(opts.hint&&opts.hint[0]===k&&opts.hint[1]===i){const m=[(a[0]+2*c[0]+b[0])/4,(a[1]+2*c[1]+b[1])/4];ctx.strokeStyle='#ffd25a';ctx.lineWidth=3;ctx.setLineDash([5,4]);ctx.beginPath();ctx.arc(m[0],m[1],16+3*Math.sin(Date.now()/160),0,7);ctx.stroke();ctx.setLineDash([]);}
      const mk=opts.marks&&opts.marks[k+':'+i];
      if(mk){const m=[(a[0]+2*c[0]+b[0])/4,(a[1]+2*c[1]+b[1])/4];ctx.fillStyle=mk==='win'?'#8be08b':'#ff8a70';ctx.font='bold 14px Georgia';ctx.textAlign='left';ctx.fillText(mk==='win'?'wins':'loses',m[0]+12,m[1]-8);}
    });
    // joints
    p.nodes.forEach((n,ni)=>{ if(n[2]) return; const used=p.edges.some((e,i)=>(!al||al[i])&&(e[0]===ni||e[1]===ni)); if(!used) return; const q=pt(f,n); ctx.fillStyle='#2a2118';ctx.beginPath();ctx.arc(q[0],q[1],3,0,7);ctx.fill();});
    if(opts.labels&&opts.labels[k]!==undefined){ctx.fillStyle='#efe6d4';ctx.font='15px Georgia';ctx.textAlign='center';const lw=ctx.measureText(opts.labels[k]).width;ctx.fillStyle='rgba(20,18,15,.78)';ctx.fillRect((f.x0+f.x1)/2-lw/2-6,Hh-20-0,lw+12,0);
      ctx.fillStyle='#e8c97a';ctx.fillText(opts.labels[k],(f.x0+f.x1)/2,gy+24);}
  });
  if(opts.parts) for(const q of opts.parts){const t=q.t;ctx.save();ctx.translate(q.x+q.vx*t,q.y+q.vy*t+0.5*900*t*t*q.g);ctx.rotate(q.rot*t);ctx.globalAlpha=Math.max(0,1-t/q.life);strokeEdge(ctx,[-q.len/2,0],[q.len/2,0],[0,0],q.c,q.w,1);ctx.restore();}
  ctx.globalAlpha=1;
}
function hitEdge(cv,board,state,mx,my,maxd){
  const xf=board._xf; if(!xf) return null; let best=null,bd=maxd||14;
  board.forEach((p,k)=>{ const f=xf[k]; p.edges.forEach((e,i)=>{ if(state&&state[k]&&!state[k][i]) return;
    const a=pt(f,p.nodes[e[0]]),b=pt(f,p.nodes[e[1]]),c=ctrl(a,b,k,i);
    for(let t=0;t<=1.001;t+=0.1){const x=(1-t)*(1-t)*a[0]+2*t*(1-t)*c[0]+t*t*b[0],y=(1-t)*(1-t)*a[1]+2*t*(1-t)*c[1]+t*t*b[1];const d=Math.hypot(x-mx,y-my);if(d<bd){bd=d;best=[k,i];}}
  });});
  return best;
}
function mkParts(board,xf,k,i,chopped){ // particles for edge i of picture k
  const p=board[k],e=p.edges[i],f=xf[k];const a=pt(f,p.nodes[e[0]]),b=pt(f,p.nodes[e[1]]);
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
  return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,len,w:7,c:e[2],rot:(Math.random()-.5)*3,vx:(Math.random()-.5)*90+(chopped?(Math.random()<.5?-80:80):0),vy:chopped?-180:-40,g:1,life:chopped?0.7:1.1,t:0,ang};
}
function sizeCanvas(cv){const r=cv.getBoundingClientRect();const dpr=Math.min(2,window.devicePixelRatio||1);const w=Math.max(200,Math.round(r.width*dpr)),h=Math.round(r.height*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}return dpr;}
// ---------- state ----------
let tab='play';const tabs=[['play','Play'],['lab','Lab'],['quiz','Quiz'],['learn','Learn']];
const main=$('#main');let raf=0;
function stopLoop(){cancelAnimationFrame(raf);raf=0;}
function loop(f){stopLoop();const step=()=>{f();raf=requestAnimationFrame(step);};raf=requestAnimationFrame(step);}
function nav(){const n=$('#tabs');n.innerHTML='';for(const [k,l] of tabs){const b=el('button',{class:k===tab?'on':''},l);b.onclick=()=>show(k);n.appendChild(b);}}
function show(t){tab=t;nav();stopLoop();main.innerHTML='';({play:viewPlay,lab:viewLab,quiz:viewQuiz,learn:viewLearn})[t]();location.hash=t;}
const outcomeText=(v,you)=>{const o=H.outcome(v);return {L:'Left (blue) wins, whoever starts',R:'Right (red) wins, whoever starts',P:'the second player wins',N:'the first player wins'}[o];};
const sideName=s=>s==='L'?'Left (blue)':'Right (red)';
// ---------- PLAY ----------
let G=null; // current game
const prog=store.get('prog',{});
function buildBoard(L){return L.specs.map(s=>typeof s==='string'?H.fromSpec(s):s);}
function viewPlay(){
  main.innerHTML='';
  const row=el('div',{class:'row'});const left=el('div',{class:'left'}),side=el('div',{class:'side'});row.append(left,side);main.appendChild(row);
  const cv=el('canvas',{class:'cv',id:'pcv'});cv.style.height=innerWidth<700?'320px':'min(62vh,520px)';left.appendChild(cv);
  const status=el('div',{class:'box',id:'pstat'});left.appendChild(status);
  const info=el('div',{class:'box'});side.appendChild(info);
  const lvbox=el('div',{class:'box'});side.appendChild(lvbox);
  lvbox.innerHTML='<h3>Levels</h3>';const lvs=el('div',{class:'lvs'});lvbox.appendChild(lvs);
  LEV.forEach((L,i)=>{const b=el('button',{},'<small>'+'★'.repeat(prog[i]||0)+'</small>'+(i+1));b.onclick=()=>start(i);if(G&&G.li===i)b.className='on';lvs.appendChild(b);});
  const tl=el('div',{class:'tools'});
  const bHint=el('button',{},'Hint'),bVal=el('button',{},'Show values'),bUndo=el('button',{},'Undo'),bRe=el('button',{},'Restart'),bNext=el('button',{},'Next →');
  tl.append(bHint,bVal,bUndo,bRe,bNext);side.appendChild(el('div',{class:'box'})).appendChild(tl);
  const help=el('div',{class:'box small'},'Chop with a click or tap. Hint highlights a winning edge and costs a star. Values shows what the engine sees: hovering an edge tells you whether chopping it wins or loses.');side.appendChild(help);
  function start(li){
    G={li,L:LEV[li],board:buildBoard(LEV[li]),you:LEV[li].you,turn:LEV[li].first==='you'?LEV[li].you:(LEV[li].you==='L'?'R':'L'),hist:[],parts:[],over:false,hints:0,vals:false,hover:null,hint:null,busy:false};
    G.state=[0].concat(G.board).slice(1).map(p=>p.edges.map(()=>true));G.hist=[];
    [...lvs.children].forEach((b,i)=>b.className=i===li?'on':'');
    render();if(G.turn!==G.you)engineMove();
  }
  function render(){
    const L=G.L;
    info.innerHTML='<h3>Level '+(G.li+1)+' of '+LEV.length+'</h3><h2>'+L.t+'</h2><p>'+L.b+'</p><p class="small">You play <b style="color:'+(G.you==='L'?COL.B:COL.R)+'">'+sideName(G.you)+'</b> and '+(L.first==='you'?'<b>move first</b>':'<b>move second</b>')+'. Green edges are shared. The engine plays perfectly.</p>';
    bVal.className=G.vals?'on':'';bVal.textContent=G.vals?'Hide values':'Show values';
    updStatus();
  }
  function curVal(){return H.boardValue(G.board,G.state);}
  function updStatus(){
    let s='';const v=curVal();
    if(G.over) s=G.msg;
    else s=(G.turn===G.you?'<b>Your move.</b> ':'<b>Engine is thinking…</b> ');
    if(G.vals&&!G.over){s+=' Total = <b class="am">'+H.name(v)+'</b> → '+outcomeText(v)+'.';}
    status.innerHTML=s;
    bUndo.disabled=!G.hist.length||G.busy;bHint.disabled=G.over||G.turn!==G.you||G.busy;
  }
  function doMove(mv,who){
    const board=G.board;const before=G.state;const after=H.apply(board,before,mv);
    const xf=board._xf;
    if(xf){G.parts.push(mkParts(board,xf,mv[0],mv[1],true));
      board[mv[0]].edges.forEach((e,i)=>{if(i!==mv[1]&&before[mv[0]][i]&&!after[mv[0]][i])G.parts.push(mkParts(board,xf,mv[0],i,false));});
      if(G.parts.length>1) setTimeout(snd.fall,120);}
    snd.chop();
    G.hist.push({state:before,turn:G.turn});
    G.state=after;G.hint=null;G.turn=who==='L'?'R':'L';
    checkEnd();
  }
  function checkEnd(){
    const mv=H.moves(G.board,G.state,G.turn);
    if(!mv.length){G.over=true;const youWin=G.turn!==G.you;
      G.msg=youWin?'<b class="ok">You win.</b> '+sideName(G.turn)+' cannot move.':'<b class="bad">You lose.</b> You have no edge left to chop.';
      if(youWin){const st=1+(G.hints?0:1)+(G.usedVals?0:1);if(st>(prog[G.li]||0)){prog[G.li]=st;store.set('prog',prog);}snd.win();const b=lvs.children[G.li];b.innerHTML='<small>'+'★'.repeat(prog[G.li])+'</small>'+(G.li+1);G.msg+=' <span class="stars">'+'★'.repeat(st)+'☆'.repeat(3-st)+'</span> '+(st<3?'(no hints and no values for three stars)':'');}
      else snd.lose();
    }
    updStatus();
  }
  function engineMove(){
    G.busy=true;updStatus();
    setTimeout(()=>{ if(!G||G.over){return;}
      const side=G.turn;const mv=H.engine(G.board,G.state,side,Math.random);
      if(!mv){G.busy=false;checkEnd();return;}
      doMove(mv,side);G.busy=false;updStatus();
      if(!G.over&&G.turn!==G.you)engineMove();
    },650);
  }
  bHint.onclick=()=>{if(G.over||G.turn!==G.you)return;const ev=H.evalMoves(G.board,G.state,G.you).filter(m=>m.win);if(ev.length){G.hint=ev[0].mv;G.hints++;snd.ok();}else{status.innerHTML='<b class="bad">No winning move exists from here</b> — the engine has the better of it. Try anything, or Undo.';snd.no();}};
  bVal.onclick=()=>{G.vals=!G.vals;if(G.vals)G.usedVals=true;render();};
  bUndo.onclick=()=>{ if(G.busy||!G.hist.length)return; // undo back to your last turn
    let h=null;while(G.hist.length){h=G.hist.pop();if(h.turn===G.you)break;}
    G.state=h.state;G.turn=h.turn;G.over=false;G.hint=null;G.parts=[];updStatus();if(G.turn!==G.you)engineMove();};
  bRe.onclick=()=>start(G.li);bNext.onclick=()=>start(Math.min(LEV.length-1,G.li+1));
  function pos(ev){const r=cv.getBoundingClientRect();return [(ev.clientX-r.left)*cv.width/r.width,(ev.clientY-r.top)*cv.height/r.height];}
  cv.onpointermove=ev=>{if(!G)return;const [x,y]=pos(ev);const h=hitEdge(cv,G.board,G.state,x,y,16*(cv.width/cv.getBoundingClientRect().width));G.hover=h;cv.style.cursor=h&&G.turn===G.you&&!G.over&&H.canCut(G.board[h[0]],G.state[h[0]],h[1],G.you)?'pointer':'default';};
  cv.onpointerleave=()=>{if(G)G.hover=null;};
  cv.onpointerdown=ev=>{ev.preventDefault();ac();if(!G||G.over||G.turn!==G.you||G.busy)return;const [x,y]=pos(ev);const h=hitEdge(cv,G.board,G.state,x,y,20*(cv.width/cv.getBoundingClientRect().width));if(!h)return;
    if(!H.canCut(G.board[h[0]],G.state[h[0]],h[1],G.you)){snd.no();status.innerHTML='<b class="bad">That edge is not yours to chop.</b> You are '+sideName(G.you)+'; green edges are shared.';return;}
    doMove(h,G.you);if(!G.over)engineMove();};
  let last=performance.now();
  loop(()=>{ if(tab!=='play')return;sizeCanvas(cv);const now=performance.now(),dt=Math.min(0.05,(now-last)/1000);last=now;
    for(const q of G.parts)q.t+=dt;G.parts=G.parts.filter(q=>q.t<q.life);
    let marks=null,labels=null;
    if(G.vals){labels=G.board.map((p,k)=>H.name(H.value(p,G.state[k])));
      if(G.hover&&G.turn===G.you&&!G.over&&H.canCut(G.board[G.hover[0]],G.state[G.hover[0]],G.hover[1],G.you)){marks={};const ns=H.apply(G.board,G.state,G.hover);const v=H.boardValue(G.board,ns);const win=G.you==='L'?H.ge0(v):H.le0(v);marks[G.hover[0]+':'+G.hover[1]]=win?'win':'lose';
        labels[G.hover[0]]=labels[G.hover[0]]+'  →  total '+H.name(v);}}
    drawBoard(cv,G.board,G.state,{hover:G.hover,hint:G.hint,parts:G.parts,labels,marks,side:G.you,dim:G.turn===G.you&&!G.over,top:20});
  });
  start(Math.min(LEV.length-1,Object.keys(prog).length));
}
// ---------- LAB ----------
let lab=null;
function labFromHash(){const m=/lab=([^&]*)/.exec(location.hash);if(m){try{return decodeURIComponent(m[1]).split('~').map(s=>H.parseTree(s));}catch(e){}}return null;}
function toSpec(roots){const s=n=>n.c+(n.ch.length?'('+n.ch.map(s).join(',')+')':'');return roots.map(s).join(',');}
function viewLab(){
  if(!lab)lab={pics:labFromHash()||[H.parseTree('B(R)'),H.parseTree('G(G)')],paint:'B',mode:'grow',sel:null};
  main.innerHTML='';
  const row=el('div',{class:'row'}),left=el('div',{class:'left'}),side=el('div',{class:'side'});row.append(left,side);main.appendChild(row);
  const cv=el('canvas',{class:'cv'});cv.style.height='min(58vh,480px)';left.appendChild(cv);
  const out=el('div',{class:'box'});left.appendChild(out);
  const tools=el('div',{class:'box'},'<h3>Build</h3>');side.appendChild(tools);
  const tl=el('div',{class:'tools'});tools.appendChild(tl);
  const bs={};for(const [c,l] of [['B','Blue'],['R','Red'],['G','Green']]){const b=el('button',{},l);b.style.borderColor=COL[c];b.onclick=()=>{lab.paint=c;lab.mode='grow';upd();};tl.appendChild(b);bs[c]=b;}
  const be=el('button',{},'✂ Erase');be.onclick=()=>{lab.mode='erase';upd();};tl.appendChild(be);
  const tl2=el('div',{class:'tools'});tools.appendChild(tl2);
  const bAdd=el('button',{},'+ Picture'),bClr=el('button',{},'Clear'),bShare=el('button',{},'Copy link'),bPlay=el('button',{class:'pri'},'Play this →');
  tl2.append(bAdd,bClr,bShare);
  tools.appendChild(el('p',{class:'small'},'Click a joint to grow an edge from it, click the grass patch under a picture to plant another stalk, or choose Erase and click an edge to remove it and everything above it.'));
  const ex=el('div',{class:'box'},'<h3>Examples</h3>');side.appendChild(ex);
  const EX=[['1','B'],['½','B(R)'],['¾','B(R(B))'],['−2','R(R)'],['*','G'],['*2','G(G)'],['↑*','G(B)'],['1+*','B(G)'],['0','B,R'],['*+*','G~G'],['{1|−1}','B,R'],['hot','B(B),R(R)']];
  const ep=el('div',{class:'tools'});ex.appendChild(ep);
  for(const [l,s] of [['1','B'],['½','B(R)'],['¾','B(R(B))'],['−2','R(R)'],['*','G'],['*2','G(G)'],['*3','G(G(G))'],['↑*','G(B)'],['1+*','B(G)'],['0','B~R'],['* + *','G~G'],['mirror','B(R(B))~R(B(R))'],['tree','B(R(B,G),G(R,B))']]){const b=el('button',{},l);b.onclick=()=>{lab.pics=s.split('~').map(H.parseTree);upd();};ep.appendChild(b);}
  bAdd.onclick=()=>{if(lab.pics.length<6){lab.pics.push(H.parseTree(lab.paint));upd();}};
  bClr.onclick=()=>{lab.pics=[H.parseTree(lab.paint)];upd();};
  bShare.onclick=()=>{const u=location.origin+location.pathname+'#lab='+encodeURIComponent(lab.pics.map(toSpec).join('~'));if(navigator.clipboard)navigator.clipboard.writeText(u);bShare.textContent='Copied ✓';setTimeout(()=>bShare.textContent='Copy link',1500);history.replaceState(null,'',u);};
  const pl=el('div',{class:'box'},'<h3>Play it</h3>');side.appendChild(pl);
  const sel1=el('select',{},'<option value="L">Left (blue)</option><option value="R">Right (red)</option>');
  const sel2=el('select',{},'<option value="you">I move first</option><option value="eng">Engine moves first</option>');
  pl.append(el('p',{class:'small'},'Take this very board against the engine.'),sel1,sel2,bPlay);
  bPlay.onclick=()=>{const L={t:'Your board',b:'Built in the Lab.',you:sel1.value,first:sel2.value,specs:lab.pics.map(toSpec)};LEV.push(L);tab='play';nav();stopLoop();main.innerHTML='';LEV.custom=LEV.length-1;viewPlay();const bs=document.querySelectorAll('.lvs button');if(bs.length)bs[LEV.length-1]?.click();};
  let board=null;
  function build(){board=lab.pics.map(r=>{const p=H.layoutTree(r);return p;});}
  function upd(){
    for(const c in bs)bs[c].className=(lab.mode==='grow'&&lab.paint===c)?'on':'';be.className=lab.mode==='erase'?'on':'';
    build();let vs=[],tot=null,err=null;
    try{const b={n:200000};vs=board.map(p=>H.value(p,null,b));tot=H.sum(vs);}catch(e){err=e;}
    if(err){out.innerHTML='<b class="bad">Too big to evaluate here</b> — keep each picture under ~20 edges.';}
    else{
      const nm=H.name(tot);
      out.innerHTML='<h3>Value</h3>'+board.map((p,k)=>'<span class="vchip">'+H.name(vs[k])+'</span>').join(' + ')+' = <b class="am" style="font-size:20px">'+nm+'</b>'
        +'<p>'+outcomeText(tot)+'.</p><p class="small">'+explain(tot)+'</p>';
    }
    lab.vals=vs;
  }
  function explain(v){const nm=H.name(v);
    if(v===H.ZERO)return 'Exactly zero: whoever moves first loses.';
    if(H.isNum(v))return (H.numVal(v)>0?'A positive number: Left is ahead by that many free moves. ':'A negative number: Right is ahead by that many free moves. ')+'Numbers are never worth moving in until you must.';
    const k=H.kind(v);
    if(/^\*\d*$/.test(nm))return 'A nimber, exactly as in Nim: the first player wins by moving to a position of value zero.';
    if(k==='infinitesimal')return 'An infinitesimal: smaller than any fraction, yet it can decide the game. '+(/[↑⇑]/.test(nm)?'Positive-ish: Left wins moving second.':'');
    return 'A hot game: whoever moves first gains by it. The other side would pay to go there first.';}
  function pos(ev){const r=cv.getBoundingClientRect();return [(ev.clientX-r.left)*cv.width/r.width,(ev.clientY-r.top)*cv.height/r.height];}
  let hov=null;
  function nodeHit(x,y){const xf=board._xf;if(!xf)return null;let best=null,bd=18*(cv.width/cv.getBoundingClientRect().width);
    board.forEach((p,k)=>{p.nodes.forEach((n,ni)=>{const q=pt(xf[k],n);const d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;best=[k,ni];}});});return best;}
  cv.onpointermove=ev=>{const [x,y]=pos(ev);if(lab.mode==='erase'){hov=hitEdge(cv,board,null,x,y,16);}else{hov=nodeHit(x,y);}};
  cv.onpointerleave=()=>{hov=null;};
  cv.onpointerdown=ev=>{ev.preventDefault();ac();const [x,y]=pos(ev);
    if(lab.mode==='erase'){const h=hitEdge(cv,board,null,x,y,18);if(!h)return;const [k,i]=h;const e=board[k].edges[i];const node=e[1];const ref=board[k].refs[node];
      const roots=lab.pics[k];const rm=(arr)=>{const ix=arr.indexOf(ref);if(ix>=0){arr.splice(ix,1);return true;}return arr.some(n=>rm(n.ch));};rm(roots);
      if(!roots.length)lab.pics.splice(k,1);if(!lab.pics.length)lab.pics.push(H.parseTree('B'));snd.chop();upd();return;}
    const h=nodeHit(x,y);if(!h)return;const [k,ni]=h;const p=board[k];const ref=p.refs[ni];
    if(ref===null){ if(lab.pics[k].length<4){lab.pics[k].push({c:lab.paint,ch:[]});snd.ok();upd();} }
    else{ if(ref.ch.length<3&&p.edges.length<22){ref.ch.push({c:lab.paint,ch:[]});snd.ok();upd();} else snd.no(); }
  };
  upd();
  loop(()=>{if(tab!=='lab')return;sizeCanvas(cv);build();const labels=lab.vals&&lab.vals.length===board.length?lab.vals.map(v=>H.name(v)):null;
    drawBoard(cv,board,null,{hover:lab.mode==='erase'?hov:null,labels,top:20,maxs:90});
    const ctx=cv.getContext('2d');const xf=board._xf;
    if(lab.mode==='grow'){board.forEach((p,k)=>{p.nodes.forEach((n,ni)=>{const q=pt(xf[k],n);const isH=hov&&hov[0]===k&&hov[1]===ni;ctx.strokeStyle=isH?COL[lab.paint]:'rgba(255,240,200,.35)';ctx.fillStyle=isH?COL[lab.paint]:'rgba(255,240,200,.08)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q[0],q[1]+(n[2]?10:0),isH?10:6,0,7);ctx.fill();ctx.stroke();});});}
  });
}
// ---------- QUIZ ----------
function rnd(n){return Math.floor(Math.random()*n);}
function randSpec(pal,ne,roots){const nodes=[];const rs=[];for(let i=0;i<roots;i++){const n={c:pal[rnd(pal.length)],ch:[]};rs.push(n);nodes.push(n);}
  for(let i=roots;i<ne;i++){const par=nodes[rnd(nodes.length)];if(par.ch.length>=2){i--;continue;}const n={c:pal[rnd(pal.length)],ch:[]};par.ch.push(n);nodes.push(n);}
  return toSpec(rs);}
function viewQuiz(){
  main.innerHTML='';const q=store.get('quiz',{best:0,right:0,total:0});let mode=store.get('qmode','who'),streak=0,cur=null,answered=false;
  const row=el('div',{class:'row'}),left=el('div',{class:'left'}),side=el('div',{class:'side'});row.append(left,side);main.appendChild(row);
  const cv=el('canvas',{class:'cv'});cv.style.height='min(46vh,380px)';left.appendChild(cv);
  const ans=el('div',{class:'box'});left.appendChild(ans);
  const sb=el('div',{class:'box'});side.appendChild(sb);
  const tl=el('div',{class:'tools'});const bw=el('button',{},'Who wins?'),bn=el('button',{},'Name the value');tl.append(bw,bn);
  function newQ(){answered=false;
    if(mode==='who'){let board,v,tries=0;do{const np=2+rnd(2);board=[];for(let i=0;i<np;i++)board.push(H.fromSpec(randSpec(['B','R','G','B','R'],2+rnd(4),1+rnd(2))));v=H.boardValue(board,board.map(p=>p.edges.map(()=>true)));tries++;}while(tries<50&&(H.outcome(v)==='P'&&Math.random()<.5));cur={board,v,o:H.outcome(v)};}
    else{let board,v;do{board=[H.fromSpec(randSpec(['B','R'],2+rnd(4),1+rnd(2)))];v=H.value(board[0]);}while(!H.isNum(v)||(H.numVal(v)===0&&Math.random()<.7));
      const val=H.numVal(v);const opts=new Set([H.name(v)]);let g=0;while(opts.size<4&&g++<60){const d=[0.25,0.5,1,2,0.125,3][rnd(6)]*(Math.random()<.5?-1:1);const w=val+d;if(Math.abs(w)<=5&&H.name(H.numGame(w))!==undefined){let nm;try{nm=H.fmtNum(w);}catch(e){continue;}opts.add(nm);}}
      cur={board,v,opts:[...opts].sort(()=>Math.random()-.5),right:H.name(v)};}
    renderQ();}
  function renderQ(){
    bw.className=mode==='who'?'on':'';bn.className=mode==='name'?'on':'';
    ans.innerHTML=mode==='who'?'<h3>Who wins this sum?</h3><p>Blue is Left, red is Right, green is either. The pictures are added: players may chop in any of them.</p>':'<h3>What is this picture worth?</h3><p>Blue edges are positive, red are negative; the numbers add in the usual way, with a fraction when a small edge sits on a bigger one.</p>';
    const bt=el('div',{class:'tools'});
    const opts=mode==='who'?[['L','Left wins, whoever starts'],['R','Right wins, whoever starts'],['N','First player wins'],['P','Second player wins']]:cur.opts.map(o=>[o,o]);
    for(const [k,l] of opts){const b=el('button',{},l);b.onclick=()=>pick(k,b);bt.appendChild(b);}ans.appendChild(bt);
    ans.appendChild(el('div',{id:'qfb'}));
    sb.innerHTML='<h3>Score</h3><p>Streak <b class="am">'+streak+'</b> · best <b>'+q.best+'</b></p><p class="small">'+q.right+' of '+q.total+' answered correctly, ever.</p>';
    sb.appendChild(tl);
  }
  function pick(k,b){if(answered)return;answered=true;const right=mode==='who'?cur.o:cur.right;const ok=k===right;q.total++;if(ok){q.right++;streak++;q.best=Math.max(q.best,streak);snd.ok();}else{streak=0;snd.no();}store.set('quiz',q);
    const fb=$('#qfb',ans);
    const vals=cur.board.map(p=>H.name(H.value(p))).join(' + ');
    fb.innerHTML=(ok?'<p class="ok"><b>Correct.</b></p>':'<p class="bad"><b>Not quite.</b></p>')+'<p>'+vals+(cur.board.length>1?' = <b class="am">'+H.name(cur.v)+'</b>':'')+' → '+outcomeText(cur.v)+'.</p>';
    [...ans.querySelectorAll('.tools button')].forEach(x=>{x.disabled=true;});
    const nb=el('button',{class:'btn pri'},'Next →');nb.onclick=newQ;fb.appendChild(nb);sb.querySelector('p').innerHTML='Streak <b class="am">'+streak+'</b> · best <b>'+q.best+'</b>';
    cv._labels=true;}
  bw.onclick=()=>{mode='who';store.set('qmode',mode);newQ();};bn.onclick=()=>{mode='name';store.set('qmode',mode);newQ();};
  newQ();
  loop(()=>{if(tab!=='quiz')return;sizeCanvas(cv);drawBoard(cv,cur.board,null,{labels:answered?cur.board.map(p=>H.name(H.value(p))):null,top:20,maxs:90});});
}
// ---------- LEARN ----------
function viewLearn(){
  main.innerHTML='';const w=el('div',{class:'prose'});main.appendChild(w);
  const secs=[
  ['The rules','<p>Blue edges belong to <b style="color:'+COL.B+'">Left</b>, red to <b style="color:'+COL.R+'">Right</b>, green to both. You chop one of your edges on your turn. Whatever is no longer joined to the grass falls away. If it is your turn and you cannot chop, you lose: this is <i>normal play</i>.</p><p>Why does that make a number appear? Count free moves. Left has 3 blue edges, Right has 2 red ones, and nothing interacts. Each player will chop one per turn, Right runs out first. Left is "one move ahead": the position is worth <b>+1</b>.</p>',['B(B(B))~R(R)']],
  ['Integers and fractions','<p>A blue stalk of height n is worth n free moves for Left, a red stalk −n. A red edge on top of a blue one is different: Left can chop the bottom and lose the red too, but if Right chops the red edge first it costs Right a move for nothing. The value comes out as <b>½</b>: a half move for Left. Stack more and you get ¾, 5/8 and so on; the value is the <i>simplest number</i> between what Left can reach and what Right can reach.</p>',['B(R)~B(R(B))~B(R(B(R)))~B(B(R))']],
  ['Zero and who moves','<p>A position equal to <b>0</b> is a win for whoever moves <i>second</i>. Add any two positions that are negatives of each other, a blue stalk and its red mirror, and whatever the first player does the second can copy it on the other side. That is the "tweedledum" strategy; it is also why positive plus negative positions cancel in the sums here.</p>',['B(B)~R(R)','B(R)~R(B)']],
  ['Green is Nim','<p>A green edge can be chopped by either. A green stalk of height n is the heap of <b>n</b> matchsticks in the game of Nim, written <b>*n</b>, and a green tree has a nim-value computed by the mex rule (smallest number not among the options). A sum of nimbers is zero exactly when the XOR of the heap sizes is zero. That is Bouton\'s theorem; the engine here recomputes it from scratch instead of assuming it.</p>',['G~G(G)~G(G(G))','G,G(G)']],
  ['Infinitesimals: ↑','<p>Put a blue edge on a green one and the value is <b>↑*</b>. The game ↑ = {0 | *} is greater than zero but smaller than every positive fraction. It is positive because Left wins no matter who starts, <i>except</i> against stars: ↑ + * is fuzzy, first player wins. Hackenbush produces infinitesimals the way arithmetic produces fractions.</p>',['G(B)','B(G)','R(G)']],
  ['Hot positions','<p>Some positions are not numbers at all: both players want to move there first. A hot game {a | b} with a &gt; b is worth more to whoever starts. The classic lesson: <i>play in the hottest game first</i>, and do not touch numbers until there is nothing else, because moving in a number gives your opponent free tempo. The Lab names such values as {…|…}.</p>',['G(B(B))~G(R(R))~G(B(R))']],
  ['How the engine thinks','<p>It builds each position\'s <b>canonical form</b>: the game {L | R} with dominated options removed (if two Left options are comparable, only the better one stays) and reversible moves bypassed (a Left move that Right can answer by going back to a position at least as good for Right is replaced by what Left can do after that answer). Canonical forms are unique, so equal games are the same object and addition and comparison are memoised. Then "does the mover win" is just the sign of a sum.</p><p>That is why it can play a 14-edge board perfectly in milliseconds without searching ahead. Full play of those boards would be millions of positions; the canonical forms are a handful.</p>',[]],
  ['Things to try','<ul><li>In the Lab, build B(R) and R(B). Their sum is 0. Make a mirror pair of a big tree; the engine will call it 0.</li><li>Try G(G,G): two stalks of height 1 on a common stalk. The value is a nimber you can predict by mex.</li><li>Try the last three levels (arch, house, bridge). Graphs with cycles are not trees, so the colour of an edge matters differently.</li></ul>',[]],
  ];
  for(const [h,body,pics] of secs){const s=el('div',{});s.innerHTML='<h3>'+h+'</h3>'+body;
    for(const g of pics){const bd=g.split('~').map(H.fromSpec);const cv=el('canvas',{class:'cv'});cv.style.height='170px';cv.style.margin='6px 0';s.appendChild(cv);
      cv._b=bd;}
    w.appendChild(s);}
  w.insertBefore(el('h2',{},'Learn'),w.firstChild);
  const cvs=[...w.querySelectorAll('canvas')];
  loop(()=>{if(tab!=='learn')return;cvs.forEach(cv=>{sizeCanvas(cv);drawBoard(cv,cv._b,null,{labels:cv._b.map(p=>H.name(H.value(p))),top:14,maxs:46});});});
}
// ---------- title ----------
(function(){const c=$('#tcv'),ctx=c.getContext('2d');const bd=['B(R(B),R)','G(G(B))','R(R(B(R)))','B,G(R)'].map(H.fromSpec);
  drawBoard(c,bd,null,{top:10,maxs:56,labels:bd.map(p=>H.name(H.value(p)))});})();
$('#go').onclick=()=>{$('#title').hidden=true;ac();};
$('#aboutb').onclick=()=>$('#about').hidden=false;$('#aboutx').onclick=()=>$('#about').hidden=true;
const mb=$('#mute');mb.textContent=muted?'✕':'♪';mb.onclick=()=>{muted=!muted;store.set('mute',muted);mb.textContent=muted?'✕':'♪';};
window.__hb={H,get G(){return G;},show,store,get lab(){return lab;}};
const t0=location.hash.replace('#','').split('&')[0].split('=')[0];
show(['play','lab','quiz','learn'].includes(t0)?t0:'play');
if(location.hash.includes('lab=')||/skip=1/.test(location.search)||t0==='lab')$('#title').hidden=true;
})();
