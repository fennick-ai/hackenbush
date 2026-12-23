const H=require('../core.js');global.window={};require('../baked.js');const LEV=window.LEVELS;
let bad=0;LEV.forEach((L,i)=>{const board=L.specs.map(s=>typeof s==='string'?H.fromSpec(s):s);let st=board.map(p=>p.edges.map(()=>true));let turn=L.first==='you'?L.you:(L.you==='L'?'R':'L');
 for(let n=0;n<200;n++){const mv=H.engine(board,st,turn);if(!mv){console.log(i+1,L.t,turn===L.you?'YOU LOSE (bad)':'you win');if(turn===L.you)bad++;break;}st=H.apply(board,st,mv);turn=turn==='L'?'R':'L';}});
console.log('bad',bad);
// hot search
for(const s of ['B(B),R(R)','B(G),G','G(B,R)','B(R),G(R)','B,R(G)','B(B(R)),R']){console.log(s,H.name(H.value(H.fromSpec(s))));}
