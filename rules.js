/* Shared, fail-closed assessment for departure groups and direct movement.
 * Precedence is decided per conflicting pair; transitive chains never override
 * a direct duty to yield. Ambiguous/cyclic scenarios are not auto-graded.
 */
(function(root){
 'use strict';
 const E=root.Engine;
 const participants=sc=>sc.cars.concat(sc.walkers||[]);
 const messages={signs:'Път без предимство: пропускаш движещите се по пътя с предимство (чл. 50, ал. 1 ЗДвП).',extra:'Допълнителна зелена стрелка: пропускаш преминаващите през кръстовището (чл. 32 ППЗДвП).',tram:'При едновременно разрешено преминаване нерелсовото ППС пропуска релсовото (чл. 8, ал. 2 и чл. 48 ЗДвП).',right:'Пропускаш идващия отдясно на равнозначни пътища или между пътища с еднакъв статут (чл. 48 и чл. 50, ал. 2 ЗДвП).',left:'При ляв завой пропускаш насрещно движещия се участник с конфликтна траектория (чл. 37, ал. 1 ЗДвП).',uturn:'При обратен завой пропускаш насрещно движещите се (чл. 38, ал. 2 ЗДвП).',lane:'Пресичаш траектория от съседна лента: пропускаш участника, чийто път пресичаш (чл. 25, чл. 35, ал. 2 и чл. 38, ал. 3 ЗДвП).',side:'Излизаш от крайпътна територия и пропускаш движещите се по пътя (чл. 37, ал. 3 ЗДвП).',ped:'Пропускаш пешеходеца, който пресича по пешеходната пътека (чл. 119, ал. 1 ЗДвП).',pedTurn:'При завой пропускаш пешеходците, които пресичат пътя, в който влизаш (чл. 119, ал. 4 ЗДвП).',bike:'При десен завой пресичаш велосипедната алея: пропускаш велосипедиста, който продължава направо по нея (чл. 25, ал. 1 и чл. 35 ЗДвП).'};
 function analyze(sc){
   const cars=participants(sc),n=cars.length,mv=cars.map(c=>c.to!=null?E.turnOf(sc,c):null),perm=cars.map(c=>c.to!=null?E.permission(sc,c):'go');
   const overridden=[];const part=perm.map(p=>p!=='stop'),cons=[],reason=new Map(),unresolved=[],conf=Array.from({length:n},()=>Array(n).fill(false));
   const index=new Map(cars.map((c,i)=>[c.n,i]));let invalid=index.size!==n||!['equal','signs','lights'].includes(sc.control);
   if(sc.control==='lights'&&sc.arms.some(a=>a.light&&!['red','green'].includes(a.light.main)))invalid=true;
   if(sc.control==='signs'&&sc.arms.some((a,i)=>a.sign==='B3'&&!sc.main?.includes(i)||['B1','B2'].includes(a.sign)&&sc.main?.includes(i)))invalid=true;
   if(cars.some((c,i)=>mv[i]==='U'&&c.lane>0&&!sc.uturnRoomException?.includes(c.n)))invalid=true;
   const lvlOf=new Map();const add=(a,b,why,lvl=0)=>{if(a===b||a==null||b==null){invalid=true;return;}if(!part[a]||!part[b])return;const key=a+':'+b;if(!reason.has(key)){cons.push([a,b]);reason.set(key,why);lvlOf.set(key,lvl);conf[a][b]=conf[b][a]=true;}};
   if(sc.expected){
     const allowed=new Set(sc.expected.flat());part.forEach((v,i)=>{if(allowed.has(cars[i].n)&&!v)invalid=true;part[i]=v&&allowed.has(cars[i].n);});
     for(const name of allowed)if(!index.has(name))invalid=true;
     // Ключ, поправен от учител: изчакването важи само за двойки с пресичащи се траектории,
     // за да не се отхвърлят равностойни подредби (напр. „3 … 1, 2“ при независими 1 и 3).
     const needs=(a,b)=>{if(!sc.expectedLoose)return true;const A=cars[a],B=cars[b];return A==null||B==null||A.to==null||B.to==null||A.arm===B.arm||E.conflict(sc,A,B);};
     sc.expected.forEach((g,k)=>g.forEach(a=>sc.expected.slice(0,k).flat().forEach(b=>{const i=index.get(a),j=index.get(b);if(i==null||j==null||needs(i,j))add(i,j,sc.note);})));
   }else if(sc.rules){
     for(const [a,b]of sc.rules)add(index.get(a),index.get(b),sc.note);
   }else{
     const literal=[],duties=[],duty=(a,b,why,lvl)=>duties.push([a,b,why,lvl]);
     const rank=c=>sc.arms[c.arm].side?-1:sc.control==='signs'?(sc.main?.includes(c.arm)?1:0):0;
     const isTram=c=>c.kind==='tram',bent=E.mainBent(sc);
     for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
       if(!part[a]||!part[b])continue;const A=cars[a],B=cars[b];
       // Пешеходец на пешеходна пътека през клон k: пречи само на ППС, които влизат от k или излизат в k.
       const wA=A.kind==='pedestrian'&&A.cross!=null,wB=B.kind==='pedestrian'&&B.cross!=null;
       if(wA||wB){if(wA&&wB)continue;const pi=wA?a:b,vi=wA?b:a,Pw=cars[pi],V=cars[vi];
         if(V.to==null){unresolved.push([a,b]);continue;}
         if(V.arm===Pw.cross||V.to===Pw.cross){conf[a][b]=conf[b][a]=true;duty(vi,pi,V.arm!==Pw.cross&&sc.control==='lights'?messages.pedTurn:messages.ped,0);}
         continue;}
       if(A.to==null||B.to==null){unresolved.push([a,b]);continue;}
       // Two actors in the same start lane require queue positions, absent here.
       const la=A.lat??A.lane+.5,lb=B.lat??B.lane+.5;
       if(A.arm===B.arm&&la===lb){unresolved.push([a,b]);continue;}
       const ra=rank(A),rb=rank(B),pa=perm[a],pb=perm[b];
       if(!E.conflict(sc,A,B)){
         // Без пресичане няма изчакване, но редът „кой след кого“ по по-силните
         // правила остава (пропускаш ВСИЧКИ отдясно / по главния път, чл. 48 и 50).
         if(ra!==rb)literal.push([ra<rb?a:b,ra<rb?b:a,1]);
         else if(isTram(A)!==isTram(B))literal.push([isTram(A)?b:a,isTram(A)?a:b,2]);
         else if(A.arm!==B.arm){const d=E.angDiff(sc.arms[A.arm].a,sc.arms[B.arm].a);if(Math.abs(d)<150&&(sc.control==='equal'||sc.control==='signs'&&(ra===0||bent)))literal.push([d>0?a:b,d>0?b:a,3]);}
         continue;
       }
       conf[a][b]=conf[b][a]=true;
       if(ra!==rb){duty(ra<rb?a:b,ra<rb?b:a,ra<0||rb<0?messages.side:messages.signs,1);continue;}
       if(sc.control==='lights'&&pa!==pb){if(pa==='extra'||pb==='extra'){duty(pa==='extra'?a:b,pa==='extra'?b:a,messages.extra,1);continue;}}
       if(isTram(A)!==isTram(B)){duty(isTram(A)?b:a,isTram(A)?a:b,messages.tram,2);continue;}
       // Велосипедист по велоалеята вдясно от лентите: завиващият надясно от същия клон го пропуска.
       if(A.arm===B.arm&&(A.kind==='bicycle')!==(B.kind==='bicycle')){const bi=A.kind==='bicycle'?a:b;duty(bi===a?b:a,bi,messages.bike,0);continue;}
       if(A.arm===B.arm){const order={R:0,S:1,L:2,U:3},left=la<lb?a:b,right=la<lb?b:a;
         const yieldIndex=order[mv[right]]>order[mv[left]]?right:left;duty(yieldIndex,yieldIndex===a?b:a,messages.lane,5);continue;}
       const d=E.angDiff(sc.arms[A.arm].a,sc.arms[B.arm].a),opposite=Math.abs(d)>=150;
       if(opposite){
         const wa=mv[a]==='U'||mv[a]==='L'&&(mv[b]==='S'||mv[b]==='R'),wb=mv[b]==='U'||mv[b]==='L'&&(mv[a]==='S'||mv[a]==='R');
         if(wa)duty(a,b,mv[a]==='U'?messages.uturn:messages.left,4);if(wb)duty(b,a,mv[b]==='U'?messages.uturn:messages.left,4);if(wa||wb)continue;
       }else if(sc.control==='equal'||sc.control==='signs'&&(ra===0||bent)){
         duty(d>0?a:b,d>0?b:a,messages.right,3);continue;
       }
       unresolved.push([a,b]);
     }
     // Шестте правила се прилагат по ред: по-долно задължение (напр. ляв завой)
     // отпада, когато по-горните правила вече подреждат двамата обратно
     // (ключът на задача 4). Кръг между задължения от едно ниво остава кръг.
     duties.sort((x,y)=>x[3]-y[3]);
     const accepted=[];
     const reach=(from,to,maxLvl)=>{const seen=new Set([from]),st=[from];while(st.length){const x=st.pop();if(x===to)return true;for(const[p,q,,l]of accepted)if(p===x&&l<=maxLvl&&!seen.has(q)){seen.add(q);st.push(q);}for(const[p,q,l]of literal)if(p===x&&l<=maxLvl&&!seen.has(q)){seen.add(q);st.push(q);}}return false;};
     for(const[a,b,why,lvl]of duties){
       if(reach(b,a,lvl-1)){overridden.push([a,b,why]);add(b,a,'Правилата се прилагат по ред: '+cars[b].n+' тръгва след '+cars[a].n+' по по-силно правило (знак, трамвай или дясна ръка), затова задължението на '+cars[a].n+' („'+why+'“) отпада, а траекториите им се пресичат.');continue;}
       accepted.push([a,b,why,lvl]);add(a,b,why,lvl);
     }
   }
   // Topological sorting detects a genuine cyclic duty to yield.
   const level=Array(n).fill(0),remaining=new Set(cars.map((c,i)=>part[i]?i:-1).filter(i=>i>=0)),groups=[];
   while(remaining.size){const ready=[...remaining].filter(a=>!cons.some(([x,b])=>x===a&&remaining.has(b)));if(!ready.length)break;groups.push(ready);for(const i of ready){level[i]=groups.length;remaining.delete(i);}}
   const deadlock=remaining.size>0,after=Array.from({length:n},()=>Array(n).fill(false));for(const[a,b]of cons)after[a][b]=true;
   for(let k=0;k<n;k++)for(let a=0;a<n;a++)for(let b=0;b<n;b++)after[a][b]||=(after[a][k]&&after[k][b]);
   const assessable=!invalid&&!deadlock&&!unresolved.length;
   return {cars,mv,perm,part,cons,conf,after,level,groups,minGroups:assessable?groups.length:null,deadlock,invalid,unresolved,assessable,bent:E.mainBent(sc),overridden,dutyLevel:(a,b)=>lvlOf.get(a+':'+b)||0,why:(a,b)=>reason.get(a+':'+b)||(()=>{const o=overridden.find(([x,y])=>x===b&&y===a);return o?'Правилата се прилагат по ред: '+cars[a].n+' минава след '+cars[b].n+' по по-силно правило (знак, трамвай или дясна ръка), затова задължението на '+cars[b].n+' да пропусне '+cars[a].n+' („'+o[2]+'“) отпада.':'Зададена зависимост за това упражнение.';})()};
 }
 function validate(sc,groups,{complete=true,departed=new Set()}={}){
   const an=analyze(sc),errors=[],pairs=[],seen=new Set(),positions=new Map(),eligible=new Set(an.cars.filter((c,i)=>an.part[i]).map(c=>c.n));
   if(!an.assessable)return {ok:false,assessable:false,errors:[an.deadlock?'Има циклично изчакване. Без допълнително условие или договорка няма автоматично оценим ред.':'Липсват достатъчно условия за автоматична оценка на този ред.'],an};
   const gs=groups.filter(g=>g.length);
   for(let k=0;k<gs.length;k++)for(const n of gs[k]){
     if(!an.cars.some(c=>c.n===n))errors.push('Непознат участник: '+n+'.');else if(!eligible.has(n))errors.push(n+' няма разрешение за движение в показаната фаза или лента.');
     if(seen.has(n))errors.push('Участник '+n+' е включен повече от веднъж.');if(departed.has(n))errors.push(n+' вече е преминал.');seen.add(n);positions.set(n,k);
   }
   if(complete)for(const n of eligible)if(!seen.has(n))errors.push('Участник '+n+' не е включен в реда.');
   if(!complete&&!seen.size)errors.push('Първо избери участниците в групата.');
   for(const[a,b]of an.cons){const A=an.cars[a].n,B=an.cars[b].n;if(!seen.has(A))continue;if(departed.has(B))continue;
     if(!positions.has(B)||positions.get(A)<=positions.get(B)){errors.push(A+' трябва първо да пропусне '+B+'. '+an.why(a,b));if(an.conf[a][b])pairs.push([A,B]);}}
   return {ok:!errors.length,assessable:true,errors:[...new Set(errors)],pairs,efficient:!errors.length&&gs.length===an.minGroups,reference:an.groups.map(g=>g.map(i=>an.cars[i].n)),an};
 }
 function schedules(sc){
   const an=analyze(sc);if(!an.assessable)return {count:null,minGroups:null};const active=an.cars.map((c,i)=>an.part[i]?i:-1).filter(i=>i>=0),n=active.length;
   if(n>16)return {count:null,minGroups:an.minGroups};const index=new Map(active.map((i,k)=>[i,k])),pre=Array(n).fill(0);for(const[a,b]of an.cons)pre[index.get(a)]|=1<<index.get(b);
   const all=(1<<n)-1,memo=new Map();function solve(done){if(done===all)return {count:1,minGroups:0};if(memo.has(done))return memo.get(done);let ready=0;for(let i=0;i<n;i++)if(!(done&(1<<i))&&(pre[i]&done)===pre[i])ready|=1<<i;let best=Infinity,count=0;
     for(let sub=ready;sub;sub=(sub-1)&ready){const r=solve(done|sub),g=r.minGroups+1;if(g<best){best=g;count=r.count;}else if(g===best)count=Math.min(1000000,count+r.count);}const out={count,minGroups:best};memo.set(done,out);return out;}return solve(0);
 }
 const checkAnswers=(q,chosen)=>{const a=Array.from(chosen);return a.length===new Set(a).size&&a.length===q.correct.length&&q.correct.every(i=>a.includes(i));};
 root.PriorityRules={analyze,validate,schedules,participants,checkAnswers};
 E.analyze=analyze;
 root.CourseReview.analysis=analyze;
 root.CourseReview.schedules=schedules;
})(typeof window==='undefined'?globalThis:window);
