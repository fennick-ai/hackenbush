// node tools/bake.js -> baked.js (levels). Random search for boards meeting each level's spec.
const H=require('../core.js'); const fs=require('fs');
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function genTree(r,pal,ne,roots){ // returns spec string with ne edges
  const nodes=[]; // each: {c,ch:[]}
  const rs=[]; for(let i=0;i<roots;i++){const n={c:pal[Math.floor(r()*pal.length)],ch:[]};rs.push(n);nodes.push(n);}
  for(let i=roots;i<ne;i++){ const par=nodes[Math.floor(r()*nodes.length)]; if(par.ch.length>=2&&r()<0.7){i--;continue;} const n={c:pal[Math.floor(r()*pal.length)],ch:[]}; par.ch.push(n); nodes.push(n); }
  const s=n=>n.c+(n.ch.length?'('+n.ch.map(s).join(',')+')':'');
  return rs.map(s).join(',');
}
const LV=[
 {t:'Count the chops',b:'Blue edges are yours (Left), red are Right\'s. Each turn, chop one edge of your colour; anything cut off from the ground falls. Whoever cannot chop loses.',pal:'BR',ne:[5,6],np:[2,2],roots:[1,2],you:'L',first:'you',kind:'int',fr:[0,1]},
 {t:'Going second',b:'The other side moves first this time. A position worth exactly 0 is a win for whoever moves second.',pal:'BR',ne:[6,8],np:[2,3],roots:[1,2],you:'L',first:'eng',kind:'zeroish',fr:[0,1]},
 {t:'Red\'s turn to lose',b:'You are Right now, red. Same rules, mirror image.',pal:'BR',ne:[6,8],np:[2,3],roots:[1,2],you:'R',first:'you',kind:'int',fr:[0,0.7]},
 {t:'Half a move',b:'A red edge on top of a blue stalk is worth less than a whole blue edge: the number is a fraction. Count in halves.',pal:'BR',ne:[6,9],np:[2,3],roots:[1,2],you:'L',first:'you',kind:'frac',fr:[0,0.5]},
 {t:'Smaller fractions',b:'Fractions can be tiny. A single move that looks like nothing may be the whole game.',pal:'BR',ne:[8,11],np:[2,3],roots:[1,2],you:'R',first:'eng',kind:'frac',fr:[0,0.5]},
 {t:'Tiny margin',b:'The total comes out a hair above zero. You are Left and move second: chop with care.',pal:'BR',ne:[9,12],np:[2,3],roots:[1,2],you:'L',first:'eng',kind:'frac',fr:[0,0.4]},
 {t:'Green is for both',b:'Green edges may be chopped by either player. A lone green stalk of height n is the Nim heap *n. Move first and leave a position worth zero.',pal:'G',ne:[6,9],np:[3,3],roots:[1,1],you:'L',first:'you',kind:'nim',fr:[0,0.4]},
 {t:'Nim with branches',b:'Green trees are Nim heaps in disguise: each tree has a nim-value (the mex rule). XOR them.',pal:'G',ne:[9,13],np:[3,4],roots:[1,2],you:'R',first:'you',kind:'nim',fr:[0,0.34]},
 {t:'Colour and green',b:'Now green stalks sit beside the blue and red. Green is a nimber: you cannot just count moves.',pal:'BRG',ne:[7,10],np:[2,3],roots:[1,2],you:'L',first:'you',kind:'mixed',fr:[0,0.34]},
 {t:'Second to move, green',b:'You are Right and move second. Be sure the board, after your reply, is worth exactly zero.',pal:'BRG',ne:[8,11],np:[2,3],roots:[1,2],you:'R',first:'eng',kind:'mixed',fr:[0,0.5]},
 {t:'A hot position',b:'Some positions are worth more to whoever moves first: a switch like {2 | −2}. Take the hot edge before the other side does.',pal:'BRG',ne:[8,11],np:[2,3],roots:[1,2],you:'L',first:'you',kind:'hot',fr:[0,0.34]},
 {t:'Ups and downs',b:'Blue on green is not quite zero and not quite a number: it is ↑, an infinitesimal, bigger than 0 but smaller than every positive fraction.',pal:'BRG',ne:[9,12],np:[3,3],roots:[1,2],you:'R',first:'you',kind:'inf',fr:[0,0.34]},
 {t:'The thicket',b:'Bigger trees. Everything you learned applies; the board is just bigger.',pal:'BRG',ne:[12,15],np:[3,3],roots:[1,2],you:'L',first:'eng',kind:'any',fr:[0,0.5]},
 {t:'Last one in the grove',b:'Four pictures, mixed colours. Exactly the sum of their values decides it.',pal:'BRG',ne:[14,18],np:[4,4],roots:[1,2],you:'R',first:'you',kind:'any',fr:[0,0.2]},
];
function classify(v){ if(H.isNum(v)){const x=H.numVal(v); return Number.isInteger(x)?'int':'frac';} const k=H.kind(v); return k==='infinitesimal'?(H.name(v).includes('*')&&!/↑|⇑|↓|⇓/.test(H.name(v))?'nimish':'inf'):'hot'; }
const out=[]; const R=rng(20261223);
for(const [li,L] of LV.entries()){
  let found=null;
  for(let at=0;at<60000&&!found;at++){
    const np=L.np[0]+Math.floor(R()*(L.np[1]-L.np[0]+1)); const ne=L.ne[0]+Math.floor(R()*(L.ne[1]-L.ne[0]+1));
    const per=[]; let left=ne; for(let i=0;i<np;i++){ const k=i===np-1?left:Math.max(2,Math.floor(left/(np-i)+ (R()-.5)*2)); per.push(Math.min(k,left-2*(np-1-i)));left-=per[i]; }
    if(per.some(x=>x<1)) continue;
    const pal=L.pal; const specs=per.map(k=>genTree(R,pal,k,Math.min(k,L.roots[0]+Math.floor(R()*(L.roots[1]-L.roots[0]+1)))));
    const board=specs.map(H.fromSpec); if(board.some(p=>p.edges.length>14)) continue;
    // validity: each picture should have both colours somewhere when pal has them (to be interesting) - skip for nim
    let v; try{ v=H.boardValue(board,board.map(p=>p.edges.map(()=>true)),{n:50000}); }catch(e){continue;}
    const me=L.you, other=me==='L'?'R':'L';
    const win= me==='L'? H.ge0(v):H.le0(v);   // you win moving second?
    const first=L.first==='you';
    let ok;
    if(first){ ok= me==='L'?H.leftWinsFirst(v):H.rightWinsFirst(v); if(!ok) continue; } else { // engine first loses
      ok= me==='L'? !H.rightWinsFirst(v):!H.leftWinsFirst(v); if(!ok) continue; }
    const c=classify(v);
    if(L.kind==='int'&&c!=='int') continue;
    if(L.kind==='frac'&&c!=='frac') continue;
    if(L.kind==='nim'&&!(v!==H.ZERO&&H.kind(v)==='infinitesimal'&&/^\*\d*$/.test(H.name(v))|| H.name(v)==='0')) continue;
    if(L.kind==='nim'&&H.name(v)==='0'&&first) continue;
    if(L.kind==='mixed'&&!(/\*/.test(H.name(v))&&!/[↑⇑↓⇓]/.test(H.name(v)))) continue;
    if(L.kind==='hot'&&c!=='hot') continue;
    if(L.kind==='inf'&&!/[↑⇑↓⇓]/.test(H.name(v))) continue;
    if(L.kind==='zeroish'&&!(v===H.ZERO||H.isNum(v))) continue;
    // difficulty: fraction of winning moves
    const st=board.map(p=>p.edges.map(()=>true));
    let frac;
    if(first){ const ev=H.evalMoves(board,st,me); frac=ev.filter(m=>m.win).length/ev.length; if(ev.filter(m=>m.win).length<1) continue; }
    else { const ev=H.evalMoves(board,st,other); const m=ev.map(x=>{const r=H.evalMoves(board,x.ns,me); return r.length?r.filter(y=>y.win).length/r.length:1;}); frac=m.reduce((a,b)=>a+b,0)/m.length; }
    if(frac<L.fr[0]||frac>L.fr[1]) continue;
    // both players must have at least a few moves
    const nm=H.moves(board,st,me).length; if(nm<2) continue;
    found={specs,frac,name:H.name(v)};
  }
  if(!found){console.error('FAILED level',li+1,L.t); continue;}
  console.error(li+1,L.t,found.specs.join(' | '),'value',found.name,'frac',found.frac.toFixed(2));
  out.push({t:L.t,b:L.b,you:L.you,first:L.first,specs:found.specs,par:null});
}
// cycle pictures
const ARCH=(c)=>({nodes:[[0,0,1],[0,1.2,0],[1.4,2.1,0],[2.8,1.2,0],[2.8,0,1]],edges:[[0,1,c[0]],[1,2,c[1]],[2,3,c[2]],[3,4,c[3]]]});
const HOUSE=(c)=>({nodes:[[0,0,1],[2.2,0,1],[0,1.4,0],[2.2,1.4,0],[1.1,2.5,0]],edges:[[0,2,c[0]],[1,3,c[1]],[2,3,c[2]],[2,4,c[3]],[3,4,c[4]]]});
const BRIDGE=(c)=>({nodes:[[0,0,1],[1.5,0,1],[3,0,1],[0.75,1.3,0],[2.25,1.3,0]],edges:[[0,3,c[0]],[3,1,c[1]],[1,4,c[2]],[4,2,c[3]],[3,4,c[4]]]});
function cyc(title,blurb,tmpl,seed,you,first,extra){
  const r=rng(seed); let best=null;
  for(let at=0;at<20000;at++){
    const n=tmpl.n; const c=[...Array(n)].map(()=>'BRG'[Math.floor(r()*3)]); const pics=tmpl.f(c); const board=[pics].concat(extra.map(H.fromSpec));
    const st=board.map(p=>p.edges.map(()=>true)); let v; try{v=H.boardValue(board,st,{n:50000});}catch(e){continue;}
    const me=you, ok=first==='you'?(me==='L'?H.leftWinsFirst(v):H.rightWinsFirst(v)):(me==='L'?!H.rightWinsFirst(v):!H.leftWinsFirst(v)); if(!ok) continue;
    if(new Set(c).size<2) continue;
    const ev=H.evalMoves(board,st,first==='you'?me:(me==='L'?'R':'L')); let frac;
    if(first==='you') frac=ev.filter(m=>m.win).length/ev.length; else frac=ev.map(x=>{const q=H.evalMoves(board,x.ns,me);return q.length?q.filter(y=>y.win).length/q.length:1;}).reduce((a,b)=>a+b,0)/ev.length;
    if(frac>0.5||(first==='you'&&frac===0)) continue;
    best={t:title,b:blurb,you,first,specs:[pics].concat(extra),frac,name:H.name(v)}; break;
  }
  if(!best) {console.error('FAILED',title);return;} console.error(title,JSON.stringify(best.specs[0].edges.map(e=>e[2]).join('')),best.name,best.frac.toFixed(2)); out.push(best);
}
cyc('Arches','Hackenbush pictures need not be trees. Chop an arch anywhere and the part still joined to the ground stays standing; chop the span between two legs and both halves survive.',{n:4,f:ARCH},11,'L','you',['B(R)']);
cyc('A house with a floor','A house: two walls, a floor, a roof. Cut a wall and the roof may still be held by the other.',{n:5,f:HOUSE},12,'R','you',['G(B)']);
cyc('The bridge','Two spans and a deck between them. The deck is a path to ground from both ends, so it is not easy to bring down.',{n:5,f:BRIDGE},13,'L','you',['R(B)','B']);
fs.writeFileSync(__dirname+'/../baked.js','window.LEVELS='+JSON.stringify(out)+';\n');
