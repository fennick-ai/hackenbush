// Combinatorial game theory + Hackenbush engine. Works in browser and node.
(function(root){
'use strict';
const H={};
// ---------- canonical games ----------
let nextId=1; const intern=new Map(); const leMemo=new Map(); const addMemo=new Map(); const negMemo=new Map();
function newGame(L,R){return {id:nextId++,L,R};}
const ZERO=newGame([],[]); intern.set('|',ZERO);
function key(L,R){return L.map(g=>g.id).sort((a,b)=>a-b).join(',')+'|'+R.map(g=>g.id).sort((a,b)=>a-b).join(',');}
function le(a,b){ // a <= b
  if(a===b) return true;
  const k=a.id*8388608+b.id; let m=leMemo.get(k); if(m!==undefined) return m;
  let r=true;
  for(const al of a.L){ if(le(b,al)){r=false;break;} }          // b <= aL  => not a<=b
  if(r) for(const br of b.R){ if(le(br,a)){r=false;break;} }
  leMemo.set(k,r); return r;
}
function uniq(a){const s=new Set(),o=[];for(const g of a){if(!s.has(g.id)){s.add(g.id);o.push(g);}}return o;}
function mk(Ls,Rs){
  let L=uniq(Ls),R=uniq(Rs),ch=true,guard=0;
  while(ch&&guard++<50){
    ch=false;
    L=L.filter(a=>!L.some(b=>b!==a&&le(a,b)));
    R=R.filter(a=>!R.some(b=>b!==a&&le(b,a)));
    const G={id:nextId++,L,R};
    for(let i=0;i<L.length&&!ch;i++){const a=L[i];
      for(const ar of a.R){ if(le(ar,G)){ L=uniq(L.slice(0,i).concat(ar.L,L.slice(i+1))); ch=true; break; } } }
    if(ch) continue;
    const G2={id:nextId++,L,R};
    for(let i=0;i<R.length&&!ch;i++){const b=R[i];
      for(const bl of b.L){ if(le(G2,bl)){ R=uniq(R.slice(0,i).concat(bl.R,R.slice(i+1))); ch=true; break; } } }
  }
  const k=key(L,R); let g=intern.get(k); if(!g){g=newGame(L,R); intern.set(k,g);} return g;
}
function neg(a){ let n=negMemo.get(a.id); if(n) return n; n=mk(a.R.map(neg),a.L.map(neg)); negMemo.set(a.id,n); negMemo.set(n.id,a); return n; }
function add(a,b){
  if(a===ZERO) return b; if(b===ZERO) return a;
  const k=a.id<b.id?a.id*8388608+b.id:b.id*8388608+a.id; let m=addMemo.get(k); if(m) return m;
  const L=[],R=[];
  for(const x of a.L) L.push(add(x,b)); for(const y of b.L) L.push(add(a,y));
  for(const x of a.R) R.push(add(x,b)); for(const y of b.R) R.push(add(a,y));
  m=mk(L,R); addMemo.set(k,m); return m;
}
function sum(arr){let s=ZERO;for(const g of arr)s=add(s,g);return s;}
const eq=(a,b)=>a===b;
const ge0=g=>le(ZERO,g), le0=g=>le(g,ZERO);
// outcome class: 'L' Left wins both, 'R' Right wins both, 'P' second player wins (=0), 'N' first player wins
function outcome(g){const a=ge0(g),b=le0(g); return a&&b?'P':a?'L':b?'R':'N';}
function leftWinsFirst(g){return g.L.some(ge0);} function rightWinsFirst(g){return g.R.some(le0);}
// ---------- numbers ----------
function isNum(g){ if(g._n!==undefined) return g._n; let ok=g.L.every(isNum)&&g.R.every(isNum);
  if(ok&&g.L.length&&g.R.length){ ok=Math.max(...g.L.map(numVal))<Math.min(...g.R.map(numVal)); }
  g._n=ok; return ok; }
function numVal(g){ if(g._v!==undefined) return g._v; let v;
  const lm=g.L.length?Math.max(...g.L.map(numVal)):null, rm=g.R.length?Math.min(...g.R.map(numVal)):null;
  if(lm===null&&rm===null) v=0;
  else if(rm===null) v=lm>=0?Math.floor(lm)+1:0;
  else if(lm===null) v=rm<=0?Math.ceil(rm)-1:0;
  else v=simplest(lm,rm);
  g._v=v; return v; }
function simplest(a,b){ // simplest dyadic strictly between a<b
  if(a<0&&b>0) return 0;
  if(b<=0) return -simplest(-b,-a);
  let n=Math.floor(a)+1; if(n<b&&a>=0) {/* integer exists */ if(a<0) return 0; return n;}
  let d=2; for(;;){ const k=Math.floor(a*d)+1; if(k/d<b) return k/d; d*=2; if(d>1e9) return (a+b)/2; } }
function numGame(v){ // build the canonical game for dyadic v
  if(Number.isInteger(v)){ if(v===0) return ZERO; if(v>0) return mk([numGame(v-1)],[]); return mk([],[numGame(v+1)]); }
  let d=1; while(!Number.isInteger(v*d)) d*=2; const p=v*d; const e=1/d;
  return mk([numGame(v-e)],[numGame(v+e)]);
}
function fmtNum(v){ if(Number.isInteger(v)) return String(v).replace('-','−'); let d=1; while(!Number.isInteger(v*d)) d*=2; const p=v*d; return (p<0?'−':'')+Math.abs(p)+'/'+d; }
// ---------- infinitesimals & names ----------
const star=n=>n===0?ZERO:mk(Array.from({length:n},(_,i)=>star(i)),Array.from({length:n},(_,i)=>star(i)));
const STAR1=star(1);
const UP=mk([ZERO],[STAR1]);
let infList=null;
function infs(){ if(infList) return infList;
  infList=[{g:ZERO,n:''}];
  for(let n=1;n<=15;n++) infList.push({g:star(n),n:'*'+(n>1?n:'')});
  let u=ZERO; for(let k=1;k<=4;k++){ u=add(u,UP); const nm=k===1?'↑':k===2?'⇑':k+'↑';
    infList.push({g:u,n:nm}); infList.push({g:add(u,STAR1),n:nm+'*'}); infList.push({g:neg(u),n:'−'+nm}); infList.push({g:neg(add(u,STAR1)),n:'−'+nm+'*'}); }
  return infList; }
const nameCache=new Map();
function name(g,depth){
  depth=depth===undefined?2:depth;
  if(g===ZERO) return '0';
  if(isNum(g)) return fmtNum(numVal(g));
  let nm=nameCache.get(g.id);
  if(nm===undefined){
    nm=null;
    for(const {g:i,n} of infs()){ const d=add(g,neg(i)); if(isNum(d)){ const v=numVal(d); nm=(v===0?'':fmtNum(v)+' + ')+n; nm=nm.replace('+ −','− '); break; } }
    nameCache.set(g.id,nm===null?'':nm);
  }
  if(nm) return nm;
  if(depth<=0) return '{…}';
  const f=s=>s.map(x=>name(x,depth-1)).join(',');
  return '{'+f(g.L)+' | '+f(g.R)+'}';
}
H.kind=function(g){ // short class for display
  if(g===ZERO) return 'zero'; if(isNum(g)) return 'number';
  for(const {g:i} of infs()){ if(i!==ZERO&&isNum(add(g,neg(i)))) return 'infinitesimal'; }
  return 'hot'; };
// ---------- Hackenbush ----------
// picture: {nodes:[[x,y,ground?]], edges:[[a,b,'B'|'R'|'G']]}
// Component value via memo. Edge list entries: {i,a,b,c,ga,gb}
const compMemo=new Map();
function comps(edges){ // split live edges into grounded components (drop floating)
  const par=new Map(); const find=x=>{while(par.get(x)!==x){par.set(x,par.get(par.get(x)));x=par.get(x);}return x;};
  for(const e of edges){ for(const n of [e.a,e.b]) if(!par.has(n)) par.set(n,n); }
  for(const e of edges){ if(!e.ga&&!e.gb) par.set(find(e.a),find(e.b)); else if(!e.ga&&e.gb){} }
  // union only non-ground endpoints
  const groups=new Map();
  for(const e of edges){ const nodes=[]; if(!e.ga) nodes.push(e.a); if(!e.gb) nodes.push(e.b);
    if(nodes.length===2) par.set(find(nodes[0]),find(nodes[1])); }
  for(const e of edges){ const r=(!e.ga)?find(e.a):(!e.gb?find(e.b):'e'+e.i); if(!groups.has(r)) groups.set(r,[]); groups.get(r).push(e); }
  const out=[]; for(const [,g] of groups){ if(g.some(e=>e.ga||e.gb)) out.push(g); }
  return out;
}
H.comps=comps;
function compValue(edges,budget){
  const k=edges.map(e=>e.i).sort((a,b)=>a-b).join(',')+'/'+(edges[0].pid||'');
  let v=compMemo.get(k); if(v) return v;
  if(budget&&--budget.n<0) throw new Error('budget');
  const L=[],R=[];
  for(const e of edges){
    const rest=edges.filter(x=>x!==e);
    let val=null;
    const getVal=()=>{ if(val===null) val=sum(comps(rest).map(c=>compValue(c,budget))); return val; };
    if(e.c==='B'||e.c==='G') L.push(getVal());
    if(e.c==='R'||e.c==='G') R.push(getVal());
  }
  v=mk(L,R); compMemo.set(k,v); return v;
}
const sigIds=new Map();
function picSig(pic){ const s=pic.edges.map(e=>e[0]+(pic.nodes[e[0]][2]?'g':'')+e[2]+e[1]+(pic.nodes[e[1]][2]?'g':'')).join(';'); let id=sigIds.get(s); if(id===undefined){id=sigIds.size+1;sigIds.set(s,id);} return id; }
H.prep=function(pic){ const pid=picSig(pic); return pic.edges.map((e,i)=>({i,a:e[0],b:e[1],c:e[2],ga:!!pic.nodes[e[0]][2],gb:!!pic.nodes[e[1]][2],pid})); };
// value of a picture given set of alive edge indices (or all)
H.value=function(pic,alive,budget){
  const all=H.prep(pic); const live=alive?all.filter(e=>alive[e.i]):all;
  return sum(comps(live).map(c=>compValue(c,budget)));
};
// after cutting edge i: returns new alive array (floating removed)
H.cut=function(pic,alive,i){
  const all=H.prep(pic); const live=all.filter(e=>alive[e.i]&&e.i!==i);
  const keep=new Set(); for(const c of comps(live)) for(const e of c) keep.add(e.i);
  return alive.map((x,j)=>x&&keep.has(j)&&j!==i);
};
H.canCut=function(pic,alive,i,side){const c=pic.edges[i][2]; return alive[i]&&(c==='G'||(side==='L'&&c==='B')||(side==='R'&&c==='R'));};
// board = array of pictures, state = array of alive arrays
H.boardValue=(board,state,budget)=>sum(board.map((p,k)=>H.value(p,state[k],budget)));
H.moves=function(board,state,side){const m=[];board.forEach((p,k)=>{p.edges.forEach((e,i)=>{if(H.canCut(p,state[k],i,side)) m.push([k,i]);});});return m;};
H.apply=function(board,state,mv){return state.map((s,k)=>k===mv[0]?H.cut(board[k],s,mv[1]):s);};
// evaluate every move for `side`: resulting value & whether it wins for the mover
H.evalMoves=function(board,state,side,budget){
  return H.moves(board,state,side).map(mv=>{const ns=H.apply(board,state,mv); const v=H.boardValue(board,ns,budget);
    const win=side==='L'?ge0(v):le0(v); return {mv,v,win,ns};});
};
// engine move choice. Prefer winning move; among them avoid giving away more (random among). If lost, play the move that leaves the opponent the fewest winning replies.
H.engine=function(board,state,side,rnd,budget){
  const ev=H.evalMoves(board,state,side,budget); if(!ev.length) return null;
  const wins=ev.filter(m=>m.win);
  rnd=rnd||Math.random;
  if(wins.length) return wins[Math.floor(rnd()*wins.length)].mv;
  const opp=side==='L'?'R':'L';
  let best=null,bs=1e9;
  for(const m of ev){ const o=H.evalMoves(board,m.ns,opp,budget); const w=o.filter(x=>x.win).length; const s=w*100+Math.floor(rnd()*3); if(s<bs){bs=s;best=m;} }
  return best.mv;
};
// ---------- forest specs ----------
// spec: "B(R,G(B))" list separated by spaces => separate pictures; within picture, top-level comma = several stalks from the ground
H.parseTree=function(s){ let p=0; function edge(){ const c=s[p++]; let ch=[]; if(s[p]==='('){p++; for(;;){ch.push(edge()); if(s[p]===','){p++;continue;} break;} p++;} return {c,ch}; }
  const roots=[]; for(;;){ roots.push(edge()); if(s[p]===','){p++;continue;} break; } return roots; };
H.layoutTree=function(roots){ // returns picture {nodes,edges} with ground y=0, up positive
  const nodes=[],edges=[],refs=[]; let x0=0;
  function width(e){ if(!e.ch.length) return 1; return Math.max(1,e.ch.reduce((a,c)=>a+width(c),0)); }
  function place(e,from,cx,w){ // from: node index, cx: centre x for this subtree of width w
    const fp=nodes[from]; const to=nodes.length; const dx=(cx-fp[0]); 
    nodes.push([fp[0]+dx*0.6,fp[1]+1,0]); edges.push([from,to,e.c]); refs[to]=e;
    let cur=cx-w/2; for(const c of e.ch){ const cw=width(c); place(c,to,cur+cw/2,cw); cur+=cw; }
  }
  for(const r of roots){ const w=width(r); const g=nodes.length; nodes.push([x0+w/2,0,1]); refs[g]=null; place(r,g,x0+w/2,w); x0+=w+0.4; }
  return {nodes,edges,refs};
};
H.fromSpec=function(s){return H.layoutTree(H.parseTree(s));};
H.stats=function(){return {games:intern.size,memo:compMemo.size};};
Object.assign(H,{ZERO,UP,STAR1,mk,add,neg,sum,le,ge0,le0,outcome,leftWinsFirst,rightWinsFirst,isNum,numVal,numGame,name,fmtNum,star});
if(typeof module!=='undefined') module.exports=H; else root.HB=H;
})(typeof window!=='undefined'?window:globalThis);
