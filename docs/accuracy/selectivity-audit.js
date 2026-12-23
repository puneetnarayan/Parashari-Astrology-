// Dev-only audit. Run: python3 -m http.server 8123 (repo root), then: node docs/accuracy/selectivity-audit.js (needs playwright). Not loaded by the app.
const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch();const p=await b.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8123/index.html');
await p.waitForFunction(()=>window.SWISSEPH_READY||window.SWISSEPH_LOAD_ERROR,null,{timeout:60000});
const out=await p.evaluate(async()=>{
 let seed=42;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
 const mods={Marriage:['MarriageTiming',[]],Property:['PropertyTiming',[5]],Childbirth:['ChildbirthTiming',[5]],Legal:['LegalMatterTiming',[5]],Debt:['LoanDebtReliefTiming',[5]],Gain:['FinancialGainTiming',[5]],Divorce:['MarriageSeparationDivorceTiming',[5]],HealthRecovery:['HealthRecoveryTiming',[5,'Recovery / Restoration']],JobChange:['JobChangeTiming',[5]],Promotion:['PromotionTiming',[5]]};
 const R={};const now=Date.now(),H=5*365.25*864e5;
 const setC=(d,lat,lon)=>{const c=generateBirthChart(d,lat,lon);state.chart={...c,birthUtc:d,birthTimeZoneInfo:{mode:'offset',offsetMinutes:330}};state.yogas=computeYogas(c.planets,c.ascendant);state.dasha=computeVimshottariDasha(c.planets.find(x=>x.name==='Moon').longitude,d);state.ashtakvarga=computeAshtakvarga(c.planets,c.ascendant.longitude);try{state.shadbala=computeShadbala(state.chart,lat,lon)}catch(e){}};
 const N=80;let firstMD=0;
 const LAT=[28.6,19.07,13.08,22.57];
 for(let i=0;i<N;i++){
  const d=new Date(now-(22+rnd()*28)*365.25*864e5);setC(d,LAT[i%4],72+rnd()*16);
  for(const [k,[g,a]] of Object.entries(mods)){
   const r=R[k]=R[k]||{cov:[],len:[],n:[],labels:{},promise:{},none:0,err:0,score:[]};
   let q;try{q=window[g].refresh(...a)}catch(e){r.err++;r.e=e.message;continue}
   if(k==='Marriage'){
     const w=[q.windows.primary,q.windows.secondary].filter(Boolean);if(!w.length)r.none++;
     w.forEach(x=>r.len.push((x.endDate-x.startDate)/864e5/30.4));
     const T=q.transitCandidates;const Q=T.filter(c=>c.qualification!=='weak'||c.convergenceFactorCount>=3);
     r.cov.push(Q.reduce((s,c)=>s+(c.endDate-c.startDate),0)/T.reduce((s,c)=>s+(c.endDate-c.startDate),0));
     const mx=Math.max(...T.map(c=>c.convergenceScore));
     r.score.push(T.filter(c=>c.convergenceScore===mx).length);
     r.labels[mx]=(r.labels[mx]||0)+1;
     r.promise[q.promise.summary.interpretation]=(r.promise[q.promise.summary.interpretation]||0)+1;
     r.n.push(w.length);continue;}
   const w=q.candidateWindows||[];r.n.push(w.length);if(!w.length)r.none++;
   const seg=w.map(x=>[Math.max(+x.startDate,now),Math.min(+x.endDate,now+H)]).filter(x=>x[1]>x[0]).sort((a,b)=>a[0]-b[0]);
   let c=0,e=now;seg.forEach(([s,t])=>{s=Math.max(s,e);if(t>s){c+=t-s;e=t}});r.cov.push(c/H);
   w.forEach(x=>{r.len.push((x.endDate-x.startDate)/864e5/30.4);const l=(x.strength&&x.strength.label)||x.qualification||'?';r.labels[l]=(r.labels[l]||0)+1});
   const np=q.natalPromise||{};const pr=np.potential||np.overall||np.pattern||np.level||np.summary||'?';const ps=typeof pr==='string'?pr:JSON.stringify(pr).slice(0,120);r.promise[ps]=(r.promise[ps]||0)+1;
  }}
 const med=a=>{a=[...a].sort((x,y)=>x-y);return a.length?+a[a.length>>1].toFixed(2):null};
 const S={};for(const k in R){const r=R[k];S[k]={charts:N,none:r.none,err:r.err,e:r.e,medCoverage:med(r.cov),minCoverage:+Math.min(...r.cov).toFixed(2),medWindowMonths:med(r.len),medCount:med(r.n),labels:r.labels,promise:r.promise,ties:med(r.score)}}
 // age test
 const ages={};for(const y of [4,10,75,88]){setC(new Date(now-y*365.25*864e5),28.6,77.2);const m=MarriageTiming.refresh().windows.primary,c=ChildbirthTiming.refresh(5).candidateWindows;ages[y]={marriage:m&&[m.startDate.toISOString().slice(0,10),m.endDate.toISOString().slice(0,10),m.qualification],childWindows:c.length,childLabel:c[0]&&(c[0].strength||c[0].classification||{}).label}}
 // relevance test: share of planets counted 'relevant'
 let rel={Legal:0,Child:0,Marriage:0},tot=0;
 for(let i=0;i<60;i++){setC(new Date(now-(22+rnd()*28)*365.25*864e5),LAT[i%4],77);PLANET_NAMES.forEach(n=>{tot++;if(LegalMatterTiming.legalFactorsForLord(n,'General').relevant)rel.Legal++;if(ChildbirthTiming.childFactorsForLord(n).relevant)rel.Child++;if(MarriageTiming.marriageFactorsForLord(n,MarriageTiming.getHouseSnapshot(7)).relevant)rel.Marriage++;})}
 for(const k in rel)rel[k]=+(rel[k]/tot).toFixed(2);
 // dasha bug
 const d=new Date(Date.UTC(1990,0,15,6,30));setC(d,28.6139,77.209);
 const md=state.dasha[0],full=VIMSHOTTARI_YEARS[md.lord],ns=new Date(+md.endDate-full*365.25*864e5);
 const right=buildSubPeriods(md.lord,full,ns).filter(x=>x.endDate>d);
 const dash={lord:md.lord,balance:md.years.toFixed(2),app:md.antardashas.map(a=>a.lord+' '+a.endDate.toISOString().slice(0,10)),correct:right.map(a=>a.lord+' '+a.endDate.toISOString().slice(0,10))};
 let wrong=0,tt=0;for(let i=0;i<2000;i++){const y=1/ 27*0;const mo=rnd()*360,bd=new Date(0);const D=computeVimshottariDasha(mo,bd);const M=D[0],n=new Date(+M.endDate-VIMSHOTTARI_YEARS[M.lord]*365.25*864e5);const C=buildSubPeriods(M.lord,VIMSHOTTARI_YEARS[M.lord],n);for(let t=1;t<20;t+=1){const at=new Date(t*365.25*864e5);if(at>=M.endDate)break;tt++;const a=M.antardashas[findCurrentIndex(M.antardashas,at)],c=C[findCurrentIndex(C,at)];if(a&&c&&a.lord!==c.lord)wrong++;}}
 // reference positions
 const ref=state.chart.planets.map(x=>x.name+' '+x.longitude.toFixed(3)+(x.retrograde?'R':'')),asc=state.chart.ascendant.longitude;
 // birth-time sensitivity
 const sens={};for(const dm of [1,2,5,10]){let c9=0,c7=0,c4=0,c1=0;for(let i=0;i<300;i++){const t=new Date(now-rnd()*50*365.25*864e5);const a=computeAscendant(t,28.6,77.2),b2=computeAscendant(new Date(+t+dm*6e4),28.6,77.2);const f=v=>vargaPosition(a,v).sign!==vargaPosition(b2,v).sign;c1+=f('D1');c4+=f('D4');c7+=f('D7');c9+=f('D9')}sens[dm+'min']={D1:c1/300,D4:c4/300,D7:c7/300,D9:c9/300}}
 return {swe:window.SWISSEPH_READY,S,ages,rel,dash,adWrongShare:+(wrong/tt).toFixed(2),ref,asc,sens};
});
console.log(JSON.stringify(out,null,1),errs);await b.close();})();
