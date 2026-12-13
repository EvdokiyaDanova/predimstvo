/* Clean course geometry and executable movement paths. Course numbers are retained. */
(function(root){
 'use strict';
 const E=root.Engine,R=root.Render;
 const car=(n,arm,to,lane=0,more={})=>({n:String(n),arm,to,lane,kind:'car',...more});
 const cross=(main)=>[0,90,180,270].map((a,i)=>({a,sign:main.includes(i)?'B3':'B1'}));
 const fixes={
  6:{control:'signs',main:[0,1],arms:[{a:90,oneway:true,sign:'B3',plate:[0,1]},{a:225,oneway:true,sign:'B3',plate:[0,1]},{a:270,sign:'B1',plate:[0,1]}],cars:[car(1,1,0),car(2,2,0)],island:true},
  9:{control:'signs',main:[1,3],arms:cross([1,3]),cars:[car(1,1,2,1),car(2,1,3),car(3,3,2),car(4,2,1)],median:true},
  10:{control:'signs',main:[1,3],arms:cross([1,3]),cars:[car(1,1,0),car(2,3,1,0,{kind:'tram',lat:3.2,outLat:-3.2}),car(3,3,0,1),car(4,3,1),car(5,2,0)],railIsland:true},
  11:{control:'signs',main:[0,1],arms:[{a:90,sign:'B3',plate:[0,1]},{a:225,sign:'B3',plate:[0,1]},{a:285,sign:'B1',plate:[0,1]}],cars:[car(1,0,2),car(2,2,0),car(3,1,0)]},
  14:{control:'signs',main:[],round:true,arms:[{a:180,sign:'B1'},{a:90,sign:'B1'},{a:270,sign:'B1'},{a:0,sign:'B1'}],cars:[car(1,0,2),car(2,1,2,0,{inRound:true})],rules:[['1','2']],roundCourse:true},
  17:{control:'signs',main:[1,3],arms:cross([1,3]),cars:[car(1,1,0),car(2,3,1),car(3,0,2)],key:'2 … 1 … 3'},
 };
 for(const w of root.WORKSHEETS){if(fixes[w.id]){Object.assign(w,fixes[w.id]);delete w.special;delete w.referenceOnly;w.note=(w.id===17?'Допълнена схема: в листа от курса има само кола 1. ':'Чиста векторна схема по листа от курса. ')+(w.note||'');}if(w.id===20)w.slip=true;}
 const originalRender=R.render;
 R.route=function(sc,c){
   if(sc.roundCourse)return c.n==='1'?[[70,225],[140,225],[165,250],[200,260],[210,360]]:[[170,145],[145,170],[142,205],[160,240],[200,260],[210,360]];
   if(sc.slip&&c.n==='1'){const p=R.P(90,R.geom(sc).R0+24,c.lane+.5);return [p,[p[0],185],[100,190],[-20,190]];}
   return null;
 };
 function actor(c,x,y,rot,st){const group=st.groupOf?.[c.n],fill=group?R.GC[(group-1)%R.GC.length]:'#fff';return `<g class="car" data-n="${c.n}" transform="translate(${x},${y}) rotate(${rot})"><rect x="-17" y="-9" width="34" height="18" rx="4" stroke="#111" stroke-width="1.7" fill="${fill}"/><path d="M17 0 H33" stroke="#111" marker-end="url(#ahk)"/><g transform="rotate(${-rot})"><text y="4.5" font-size="13" font-weight="800" text-anchor="middle" fill="${group?'#fff':'#111'}">${c.n}</text></g><rect data-n="${c.n}" x="-24" y="-18" width="48" height="36" fill="transparent"/></g>`;}
 R.render=function(sc,st={}){
   if(sc.roundCourse){
     let svg='<svg class="scheme" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема на кръгово кръстовище"><defs><marker id="ahk" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#111"/></marker></defs><rect width="400" height="400" fill="var(--grass)"/><path d="M0 200H400 M200 0V400" stroke="var(--road)" stroke-width="72"/><circle cx="200" cy="200" r="78" fill="var(--road)"/><circle cx="200" cy="200" r="36" fill="var(--grass)" stroke="#fff" stroke-width="2"/><path d="M0 200H122 M278 200H400 M200 0V122 M200 278V400" stroke="#fff" stroke-width="1.5" stroke-dasharray="7 6"/>';
     if(st.showPaths)for(const c of sc.cars){const ps=R.route(sc,c);svg+=`<polyline points="${ps.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${R.GC[((st.groupOf?.[c.n]||1)-1)%R.GC.length]}" stroke-width="3"/>`;}
     sc.arms.forEach((a,i)=>{if(!a.sign)return;const pos=R.P(a.a,100,2.4),hidden=sc.hidden?.includes(i)&&!st.reveal,ans=st.hiddenAns?.[i];const rot=R.signRot(a.a),type=hidden?ans?.sign||'q':a.sign;svg+=`<g class="pt-sign" transform="translate(${pos[0]},${pos[1]}) rotate(${rot})"><line x1="0" y1="6" x2="0" y2="${hidden?19:36}" stroke="#4b5563" stroke-width="2.4" stroke-linecap="round"/>${type==='q'?`<g transform="rotate(${-rot})">${R.signSVG('q',0,0)}</g>`:type==='B3'&&R.squareFix(rot)?`<g transform="rotate(${R.squareFix(rot)})">${R.signSVG(type,0,0)}</g>`:R.signSVG(type,0,0)}${hidden?'':`<g transform="translate(0,23)" aria-label="Г12 Кръгово движение"><circle r="10" fill="#1764ad" stroke="#fff"/><text y="6" text-anchor="middle" font-size="19" fill="#fff">↺</text></g>`}</g>`;if(hidden&&st.quadrants){const q=R.quadrants(sc)[i],b=R.P(a.a,100,3.6);if(q)svg+=`<g transform="translate(${b[0]},${b[1]})"><circle r="8.5" fill="#1d5fbf" stroke="#fff" stroke-width="1.5"/><text y="3.6" font-size="10.5" font-weight="800" fill="#fff" text-anchor="middle">${q}</text></g>`;}if(hidden)svg+=`<circle data-arm="${i}" cx="${pos[0]}" cy="${pos[1]}" r="22" fill="transparent"/>`;});
     svg+=actor(sc.cars[0],70,225,0,st)+actor(sc.cars[1],170,145,135,st);return svg+'</svg>';
   }
   let svg=originalRender(sc,st),extra='';
   if(sc.slip){const p=R.P(90,R.geom(sc).R0+24,2.5);const road=`<path d="M${p[0]} ${p[1]} C${p[0]} 185 100 190 -20 190" fill="none" stroke="var(--road)" stroke-width="34"/>`;svg=svg.replace(/(<g transform="[^"]+" class="car)/,road+'$1');}
   if(sc.median){const r=R.geom(sc).R0;extra+=`<rect x="196" y="0" width="8" height="${200-r-5}" rx="3" fill="var(--grass)" stroke="#fff"/><rect x="196" y="${200+r+5}" width="8" height="${195-r}" rx="3" fill="var(--grass)" stroke="#fff"/>`;}
   if(sc.railIsland){extra+='<path d="M250 0V120 M250 280V400" stroke="var(--grass)" stroke-width="9"/>';}
   if(sc.slip)extra+='<path d="M156 150L158 174L141 174Z" fill="var(--grass)" stroke="#fff" stroke-width="1.5"/>';
   if(extra)svg=svg.replace(/(<g transform="[^"]+" class="car)/,extra+'$1');
   return svg;
 };
 root.CourseReview={};
})(typeof window==='undefined'?globalThis:window);
