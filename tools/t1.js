const H=require('../core.js');
const v=s=>H.name(H.value(H.fromSpec(s)));
const T={'B':'1','B(B)':'2','R(R(R))':'−3','B(R)':'1/2','B(B(R))':'3/2','B(R(R))':'1/4','G':'*','G(G)':'*2','G(G(G))':'*3','B(R(B))':'?','R(B)':'−1/2','G(B)':'?','B(G)':'?','R(G)':'?','G(R)':'?','B,R':'0','B(R),R(B)':'0','G(G),G':'*3'};
for(const k in T) console.log(k.padEnd(14),v(k),'   expect',T[k]);
const u=H.value(H.fromSpec('G(B)')); console.log('GB=up?',u===H.UP);
// nim check
console.log(H.outcome(H.value(H.fromSpec('G,G(G),G(G(G))'))));
