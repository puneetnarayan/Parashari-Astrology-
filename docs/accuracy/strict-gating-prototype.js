// Dev-only audit. Run: python3 -m http.server 8123 (repo root), then: node docs/accuracy/strict-gating-prototype.js (needs playwright). Not loaded by the app.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('http://localhost:8123/index.html');await p.waitForFunction(()=>window.SWISSEPH_READY,null,{timeout:60000});
console.log(JSON.stringify(await p.evaluate(()=>{const now=Date.now(),M=30.4375*864e5;let seed=42;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
const si=l=>Math.floor(normalizeDegrees(l)/30)%12;const hit=(n,from,t)=>from===t||(ASPECT_OFFSETS[n]||[7]).some(o=>(from+o-1)%12===t);
const cfg={marriage:{h:7,sup:[2,11],k:['Venus','Jupiter']},property:{h:4,sup:[2,11],k:['Mars']},child:{h:5,sup:[2,11],k:['Jupiter']}};
const tr=[];for(let m=0;m<60;m++){const d=new Date(now+m*M);tr.push([d,si(computeSingleLongitude('Jupiter',d)),si(computeSingleLongitude('Saturn',d))])}
const out={};
for(const[k,c]of Object.entries(cfg)){const cov=[],tcov=[],dcov=[];let zero=0;for(let i=0;i<200;i++){const d=new Date(now-(22+rnd()*28)*365.25*864e5);const ch=generateBirthChart(d,28.6,72+rnd()*16);const D=computeVimshottariDasha(ch.planets.find(x=>x.name==='Moon').longitude,d);
const A=si(ch.ascendant.longitude),P=n=>ch.planets.find(x=>x.name===n);const hs=h=>(A+h-1)%12,L=h=>SIGN_LORD[SIGNS[hs(h)]];
const occ=ch.planets.filter(x=>x.house===c.h).map(x=>x.name);const prim=new Set([L(c.h),...occ,...P(L(c.h)).conjunctWith]);const sec=new Set([...prim,...c.k,...c.sup.map(L)]);
let n=0,t=0,q=0;tr.forEach(([dt,j,s])=>{const md=D[findCurrentIndex(D,dt)];const ad=md.antardashas[findCurrentIndex(md.antardashas,dt)];const pds=buildSubPeriods(ad.lord,ad.years,ad.startDate);const pd=pds[findCurrentIndex(pds,dt)];
const da=(prim.has(md.lord)||prim.has(ad.lord))&&sec.has(ad.lord)&&sec.has(pd.lord);const T=[hs(c.h),si(P(L(c.h)).longitude)];const dt2=T.some(x=>hit('Jupiter',j,x))&&T.some(x=>hit('Saturn',s,x));if(da)q++;if(dt2)t++;if(da&&dt2)n++});
cov.push(n/60);tcov.push(t/60);dcov.push(q/60);if(!n)zero++}const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3);out[k]={dashaOnly:mean(dcov),transitOnly:mean(tcov),both:mean(cov),chartsWithNoWindowIn5y:zero/200,max:Math.max(...cov)}}
return out}),null,1));await b.close()})()
