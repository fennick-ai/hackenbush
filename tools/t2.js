const H=require('../core.js');
let t=Date.now();
for(const s of ['B(R(B(R(B(R(B(R(B(R)))))))))','B(B(R,G(B,R)),R(B(R),G))','G(G(G(G(G(G(G(G)))))))','B(R(B,R(B,R)),G(R,B(G)))','B(R(B(R,G),R(G,B)),G(B(R),R(B)))']){
 const p=H.fromSpec(s); const v=H.value(p); console.log(s.length,p.edges.length,H.name(v),Date.now()-t,'ms',H.stats()); }
