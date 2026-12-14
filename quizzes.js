/* Two subject banks from the public IAAA exam export, with local progress. */
(()=>{
 'use strict';
 const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let data,pending;const states={};let saved={};try{saved=JSON.parse(localStorage.getItem('priority-quiz-v1')||'{}')||{}}catch{}
 const persist=()=>{try{localStorage.setItem('priority-quiz-v1',JSON.stringify(saved))}catch{}};
 const modal=document.createElement('dialog');modal.className='pt-dlg quiz-dialog';document.body.append(modal);
 for(const [key,title,icon]of [['categories','Изпит: категории','▤'],['priority-questions','Изпит: предимство','◇']]){
   const section=document.createElement('section');section.id='v-'+key;section.className='quiz-screen';section.hidden=true;$('main').append(section);
   const nav=document.createElement('button');nav.dataset.tab=key;nav.innerHTML='<span class="ti">'+icon+'</span>'+title;$('.tabbar').append(nav);
   const s=states[key]={key,title,section,bank:null,index:0,selected:new Set(),checked:false,wrongOnly:false,session:0};
   section.addEventListener('change',ev=>{if(ev.target.matches('[data-quiz-index]')){s.index=+ev.target.value;reset(s);}});
   section.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(examClick(s,b))return;
     if(b.dataset.answer!=null&&!s.checked){const i=+b.dataset.answer;s.selected.has(i)?s.selected.delete(i):s.selected.add(i);paintChoices(s);}
     if(b.dataset.quiz==='check'&&!s.checked&&s.selected.size&&s.mediaReady){const q=s.bank[s.index],ok=window.PriorityRules.checkAnswers(q,s.selected);s.checked=true;s.session++;const h=saved[key]||(saved[key]={});const old=h[q.id]||{attempts:0,correct:0};h[q.id]={attempts:old.attempts+1,correct:old.correct+(ok?1:0),last:ok,date:new Date().toISOString()};persist();draw(s);}
     if(b.dataset.quiz==='next'){const q=s.bank[s.index];if(s.wrongOnly&&q&&saved[key]?.[q.id]?.last===true){s.bank=s.bank.filter(x=>x!==q);s.fixedAll=!s.bank.length;s.index=s.bank.length?s.index%s.bank.length:0;}else s.index=(s.index+1)%s.bank.length;reset(s);}
     if(b.dataset.quiz==='skip'||b.dataset.quiz==='prev'){s.index=(s.index+(b.dataset.quiz==='prev'?-1:1)+s.bank.length)%s.bank.length;reset(s);}
     if(b.dataset.quiz==='retry')load(s);
     if(b.dataset.quiz==='wrong'){s.wrongOnly=!s.wrongOnly;setBank(s);}
     if(b.dataset.quiz==='stats'){const h=Object.values(saved[key]||{}),attempts=h.reduce((a,x)=>a+x.attempts,0),right=h.reduce((a,x)=>a+x.correct,0);modal.innerHTML='<h3>'+s.title+' · напредък</h3><p>Различни въпроси: <b>'+h.length+'</b></p><p>Верни отговори: <b>'+right+'/'+attempts+'</b> ('+(attempts?Math.round(right/attempts*100):0)+'%)</p><p>Остават за повторение: <b>'+h.filter(x=>!x.last).length+'</b></p>'+examStats(key)+'<p class="small">Статистиката се пази в този браузър.</p><button class="btn" data-close-quiz>Затвори</button>';modal.showModal();}
   });
 }
 modal.addEventListener('click',e=>{if(e.target.closest('[data-close-quiz]'))modal.close();const x=e.target.closest('[data-exam-modal]');if(x){modal.close();const s=states[x.dataset.key];if(x.dataset.examModal==='submit')finishExam(s);if(x.dataset.examModal==='quit'){s.exam=null;draw(s);}}});

 /* ---- Пробен изпит: случайни въпроси, часовник, отговорите се виждат накрая. Праг 90% като на изпита в ИААА. ---- */
 const EXAM_N=20,PASS=.9;
 const mmss=ms=>{const t=Math.max(0,Math.ceil(ms/1000));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
 const bankAll=s=>data[s.key==='categories'?'categories':'priority'];
 const examSpec=s=>{const n=Math.min(EXAM_N,bankAll(s).length);return {n,min:Math.max(1,Math.round(n*40/45)),need:Math.ceil(n*PASS)};};
 function startExam(s){const {n,min}=examSpec(s);const qs=bankAll(s).map(q=>[Math.random(),q]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
   s.exam={run:true,qs,ans:qs.map(()=>new Set()),i:0,start:Date.now(),end:Date.now()+min*60000,review:-1};draw(s);try{history.pushState({tab:s.key,exam:1},'');}catch{}}
 function finishExam(s){const e=s.exam;if(!e||!e.run)return;e.run=false;if(modal.open)modal.close();e.ms=Math.min(Date.now(),e.end)-e.start;
   e.ok=e.qs.map((q,i)=>e.ans[i].size>0&&window.PriorityRules.checkAnswers(q,e.ans[i]));
   const right=e.ok.filter(Boolean).length,{n,need}=examSpec(s);e.pass=right>=need;
   const h=saved[s.key]||(saved[s.key]={}),now=new Date().toISOString();
   e.qs.forEach((q,i)=>{const old=h[q.id]||{attempts:0,correct:0};h[q.id]={attempts:old.attempts+1,correct:old.correct+(e.ok[i]?1:0),last:e.ok[i],date:now};});
   const list=examList();list.push({bank:s.key,date:now,n,ok:right,need,pass:e.pass,ms:e.ms});saved._exams=list.slice(-50);persist();draw(s);}
 setInterval(()=>{Object.values(states).forEach(s=>{const e=s.exam;if(!e||!e.run)return;const left=e.end-Date.now();if(left<=0)return finishExam(s);
   const t=s.section.querySelector('.quiz-timer');if(t){t.textContent='⏱ '+mmss(left);t.classList.toggle('low',left<60000);}});},500);
 function examClick(s,b){const e=s.exam;if(!e){if(b.dataset.quiz==='exam'){s.exam={intro:true};draw(s);return true;}return false;}
   const a=b.dataset.exam;
   if(e.intro){if(a==='start')startExam(s);else if(a==='cancel'){s.exam=null;draw(s);}return true;}
   if(e.run){if(b.dataset.answer!=null){const set=e.ans[e.i],k=+b.dataset.answer;set.has(k)?set.delete(k):set.add(k);draw(s);return true;}
     if(a==='go'){e.i=+b.dataset.i;draw(s);return true;}
     if(a==='prev'||a==='next'){e.i=Math.max(0,Math.min(e.qs.length-1,e.i+(a==='next'?1:-1)));draw(s);return true;}
     if(a==='submit'){const empty=e.ans.filter(x=>!x.size).length;if(!empty){finishExam(s);return true;}
       modal.innerHTML='<h3>Предаваш ли изпита?</h3><p>Без отговор: <b>'+empty+'</b> '+(empty===1?'въпрос':'въпроса')+'. Те се броят за грешни.</p><div class="actions"><button class="btn ghost" data-close-quiz>Продължи изпита</button><button class="btn primary" data-exam-modal="submit" data-key="'+s.key+'">Предай</button></div>';modal.showModal();return true;}
     if(a==='quit'){modal.innerHTML='<h3>Да прекъсна ли изпита?</h3><p>Отговорите няма да се запишат.</p><div class="actions"><button class="btn ghost" data-close-quiz>Продължи изпита</button><button class="btn primary" data-exam-modal="quit" data-key="'+s.key+'">Прекъсни</button></div>';modal.showModal();return true;}
     return true;}
   if(a==='review'){e.review=+b.dataset.i;draw(s);return true;}
   if(a==='result'){e.review=-1;draw(s);return true;}
   if(a==='again'){startExam(s);return true;}
   if(a==='wrong'){s.exam=null;s.wrongOnly=true;setBank(s);return true;}
   if(a==='close'){s.exam=null;draw(s);return true;}
   return !b.closest('[data-theory],[data-report],[data-ask]');}
 function answersHTML(q,sel,checked){return '<div class="quiz-answers">'+q.options.map((a,i)=>'<button data-answer="'+i+'" aria-pressed="'+sel.has(i)+'" '+(checked?'disabled':'')+' class="quiz-answer '+(checked?(q.correct.includes(i)?'correct':sel.has(i)?'wrong':''):sel.has(i)?'selected':'')+'"><b>'+(checked&&q.correct.includes(i)?'✓':sel.has(i)?'●':'○')+'</b><span>'+esc(a)+'</span></button>').join('')+'</div>';}
 function mediaHTML(q){return q.video?'<video controls playsinline preload="metadata" class="quiz-media" src="'+esc(q.video)+'">Видеото не се поддържа.</video>':q.image?'<a class="quiz-image" href="'+esc(q.image)+'" target="_blank" rel="noopener" aria-label="Отвори изображението в пълен размер"><img src="'+esc(q.image)+'" alt="Илюстрация към въпрос '+q.id+'"></a>':'';}
 function drawExam(s){const e=s.exam,{n,min,need}=examSpec(s);let h;
   if(e.intro){h='<div class="quiz-toolbar"><b>⏱ Пробен изпит · '+s.title.replace('Изпит: ','')+'</b></div><div class="quiz-exam-intro"><h2>Пробен изпит</h2>'+(window.PRHow?PRHow.tiles([['📝',n,'случайни въпроса'],['⏱',min+' мин','за целия изпит'],['🎯',need+'/'+n,'за успех ('+Math.round(PASS*100)+'%)'],['✅','накрая','виждаш верните']]):'<ul><li><b>'+n+'</b> въпроса</li><li><b>'+min+'</b> минути</li></ul>')+'<p class="small">Може да се връщаш към всеки въпрос и да сменяш отговора, докато не предадеш.</p><div class="actions"><button class="btn ghost" data-exam="cancel">Отказ</button><button class="btn primary" data-exam="start">Започни</button></div></div>';}
   else if(e.run){const q=e.qs[e.i],last=e.i===e.qs.length-1,done=e.ans.filter(x=>x.size).length;
     h='<div class="quiz-toolbar quiz-exam-bar"><b>Въпрос '+(e.i+1)+'/'+e.qs.length+'</b><span class="quiz-timer'+(e.end-Date.now()<60000?' low':'')+'" role="timer" aria-label="Оставащо време">⏱ '+mmss(e.end-Date.now())+'</span><button class="chip quiz-quit" data-exam="quit" aria-label="Прекъсни изпита">✕</button><button class="chip quiz-submit" data-exam="submit">Предай ('+done+'/'+e.qs.length+')</button></div>';
     h+='<div class="quiz-exam-grid" role="group" aria-label="Въпроси">'+e.qs.map((x,i)=>'<button data-exam="go" data-i="'+i+'" class="'+(i===e.i?'cur ':'')+(e.ans[i].size?'done':'')+'" aria-label="Въпрос '+(i+1)+(e.ans[i].size?', отговорен':'')+'">'+(i+1)+'</button>').join('')+'</div>';
     h+='<div class="quiz-body"><h2>'+esc(q.q)+'</h2>'+mediaHTML(q)+(q.correct.length>1?'<p class="quiz-count many">Верни: '+q.correct.length+' – отбележи всички</p>':'')+answersHTML(q,e.ans[e.i],false)+'</div>';
     h+='<div class="quiz-footer quiz-exam-nav"><button class="btn ghost" data-exam="prev" '+(e.i?'':'disabled')+'>‹ Назад</button>'+(last?'<button class="btn primary" data-exam="submit">Предай изпита</button>':'<button class="btn primary" data-exam="next">Напред ›</button>')+'</div>';}
   else if(e.review>=0){const i=e.review,q=e.qs[i];
     h='<div class="quiz-toolbar"><b>Въпрос '+(i+1)+' · '+(e.ok[i]?'✓ верен':'✕ грешен')+'</b><button class="chip staff-only" data-report="question:'+q.id+'">✎ Поправи</button><button class="chip student-only" data-ask="question:'+q.id+'">💬 Питай учителя</button></div><div class="quiz-body"><h2>'+esc(q.q)+'</h2>'+mediaHTML(q)+answersHTML(q,e.ans[i],true)+'</div><div class="quiz-footer">'+(e.ok[i]?'':explain(q,e.ans[i],s.key))+(e.ans[i].size?'':'<p class="small">Нямаше отговор.</p>')+'<button class="btn primary" data-exam="result">← Към резултата</button></div>';}
   else{const right=e.ok.filter(Boolean).length;
     h='<div class="quiz-toolbar"><b>⏱ Резултат от пробния изпит</b></div><div class="quiz-exam-result '+(e.pass?'pass':'fail')+'" role="status"><div class="big">'+(e.pass?'✓ Издържан':'✕ Неиздържан')+'</div><div><b>'+right+'/'+e.qs.length+'</b> верни ('+Math.round(right/e.qs.length*100)+'%) · нужни '+need+' · време '+mmss(e.ms)+'</div></div>';
     h+='<p class="small">Докосни въпрос, за да видиш верния отговор:</p><div class="quiz-exam-grid result">'+e.qs.map((x,i)=>'<button data-exam="review" data-i="'+i+'" class="'+(e.ok[i]?'ok':'bad')+'" aria-label="Въпрос '+(i+1)+(e.ok[i]?' верен':' грешен')+'">'+(i+1)+'<small>'+(e.ok[i]?'✓':'✕')+'</small></button>').join('')+'</div>';
     h+='<div class="quiz-footer quiz-exam-nav"><button class="btn ghost" data-exam="close">Към упражненията</button>'+(right<e.qs.length?'<button class="btn ghost" data-exam="wrong">Упражнявай грешните</button>':'')+'<button class="btn primary" data-exam="again">Нов изпит</button></div>';}
   s.section.innerHTML=h;}
 const examList=()=>Array.isArray(saved._exams)?saved._exams:Object.values(saved._exams||{});
 function examStats(key){const l=examList().filter(e=>e.bank===key);if(!l.length)return '';return '<p>Пробни изпити: <b>'+l.filter(e=>e.pass).length+'/'+l.length+'</b> издържани · последен: '+l[l.length-1].ok+'/'+l[l.length-1].n+'</p>';}
 function reset(s){s.selected=new Set();s.checked=false;draw(s);}
 function paintChoices(s){s.section.querySelectorAll('[data-answer]').forEach(b=>{const on=s.selected.has(+b.dataset.answer);b.setAttribute('aria-pressed',String(on));b.classList.toggle('selected',on);b.querySelector('b').textContent=on?'●':'○';});const check=s.section.querySelector('[data-quiz="check"]');if(check)check.disabled=!s.selected.size||!s.mediaReady;}
 function bindMedia(s,q){
   s.mediaReady=!(q.image||q.video);const el=s.section.querySelector('.quiz-image img,video'),status=s.section.querySelector('.quiz-media-status');
   const current=()=>s.bank?.[s.index]===q&&(!el||s.section.contains(el));
   const ready=()=>{if(!current())return;s.mediaReady=true;if(status)status.textContent='';if(!s.checked)paintChoices(s);};
   const failed=()=>{if(!current())return;s.mediaReady=false;if(status)status.textContent='Илюстрацията или видеото не се зареди. Отвори източника или избери отново въпроса.';if(!s.checked)paintChoices(s);};
   if(el){el.addEventListener(q.video?'loadeddata':'load',ready,{once:true});el.addEventListener('error',failed,{once:true});if(q.video?el.readyState>=2:el.complete&&el.naturalWidth>0)ready();else if(q.video?el.error:el.complete)failed();}
 }
 function setBank(s){const all=data[s.key==='categories'?'categories':'priority'];s.bank=s.wrongOnly?all.filter(q=>saved[s.key]?.[q.id]?.last===false):all;s.index=0;s.fixedAll=false;reset(s);}
 async function load(s){s.section.innerHTML='<p role="status">Зареждам въпросите…</p>';try{pending||=(async()=>{const r=await fetch('questions.json');if(!r.ok)throw Error();const j=await r.json();return window.PRCorrections?window.PRCorrections.applyQuestions(j):j;})();data=await pending;setBank(s);}catch{pending=null;s.section.innerHTML='<p>Въпросите не се заредиха.</p><button class="btn" data-quiz="retry">Опитай пак</button>';}}
 // Линк към въпрос (#q=5159): отваря правилния раздел и въпроса.
 async function ensureData(){if(data)return data;pending||=(async()=>{const r=await fetch('questions.json');if(!r.ok)throw Error();const j=await r.json();return window.PRCorrections?window.PRCorrections.applyQuestions(j):j;})();data=await pending;return data;}
 window.PRQuiz={
   async find(id){const d=await ensureData();return d.categories.concat(d.priority).find(q=>String(q.id)===String(id));},
   async open(id){const d=await ensureData();const key=d.categories.some(q=>String(q.id)===String(id))?'categories':'priority-questions';const s=states[key];
     $('.tabbar [data-tab="'+key+'"]').click();if(!s.bank)await load(s);if(s.wrongOnly){s.wrongOnly=false;setBank(s);}
     const i=s.bank.findIndex(q=>String(q.id)===String(id));if(i>=0){s.index=i;reset(s);}return i>=0;},
   reapply(){if(!data||!window.PRCorrections)return;window.PRCorrections.applyQuestions(data);Object.values(states).forEach(s=>{if(s.bank)draw(s);});},
   /* Бутон „Назад“ по време на пробния изпит: пита преди прекъсване; при преглед на въпрос връща към резултата. */
   back(){const s=Object.values(states).find(x=>!x.section.hidden),e=s&&s.exam;if(!e)return false;
     if(e.run){const q=s.section.querySelector('[data-exam="quit"]');if(q)q.click();return true;}
     if(e.review>=0){e.review=-1;draw(s);return true;}
     if(e.intro){s.exam=null;draw(s);return true;}
     return false;},
   current(){const s=Object.values(states).find(x=>!x.section.hidden);return s&&s.bank?{key:s.key,q:s.bank[s.index]}:null;},
   info(){const s=Object.values(states).find(x=>!x.section.hidden);if(!s)return null;const q=s.bank&&!s.exam?s.bank[s.index]:null;return {key:s.key,title:s.title,q,exam:s.exam?(s.exam.run?'run':s.exam.intro?'intro':'result'):'',topic:window.PRTheory?PRTheory.topicFor(q,s.key):'',done:Object.keys(saved[s.key]||{}).length,total:s.bank?s.bank.length:0};},
   stats(){const s=Object.values(states).find(x=>!x.section.hidden);if(!s)return;const b=document.createElement('button');b.dataset.quiz='stats';b.hidden=true;s.section.append(b);b.click();b.remove();}
 };
 // Обяснение след грешка: текст от explanations.js, иначе верните отговори; плюс бележка от корекция.
 function explain(q,sel,sec){
   const n=q.correct.length,list=q.correct.map(i=>'„'+esc(q.options[i])+'“').join(', '),hit=q.correct.filter(i=>sel.has(i)).length,wrong=[...sel].filter(i=>!q.correct.includes(i)).length;
   // След поправка от учител старото обяснение може да противоречи – показваме неговото и новите верни отговори.
   const fixed=q.correction&&q.correction.note,why=fixed?'':(window.PR_EXPLAIN||{})[q.id];
   let h='<div class="quiz-explain"><b>Защо?</b> '+(fixed?'✎ <b>'+esc(q.correction.by||'Учител')+':</b> '+esc(q.correction.note)+'<br>'+(n>1?'Верните отговори са: ':'Верният отговор е: ')+list+'.':why?esc(why):(n>1?'Верните отговори са: ':'Верният отговор е: ')+list+'.');
   if(n>1)h+='<br><small>Тук има '+n+' верни отговора. Отбелязал си '+hit+' от тях'+(wrong?' и '+wrong+' грешн'+(wrong>1?'и':'о'):'')+'. Въпросът е верен само когато са отбелязани всички верни и нищо друго.</small>';
   if(window.PRTheory)h+='<button class="quiz-theory" data-theory="'+PRTheory.topicFor(q,sec)+'">📖 Прочети теорията по темата</button>';
   return h+'</div>';
 }
 function draw(s){
   if(!s.bank)return;if(s.exam)return drawExam(s);const q=s.bank[s.index],h=saved[s.key]||{},done=Object.keys(h).length;
   let html='<div class="quiz-toolbar quiz-main-bar"><b>'+s.title+'</b>'+'<button class="chip pt-task-btn" data-nav-task title="Теория и въпрос към учителя за този въпрос" aria-label="За този въпрос: теория и въпрос към учителя">ⓘ <span><span class="long">За </span>въпроса</span></button>'+'<button class="chip quiz-exam-btn" data-quiz="exam" title="20 въпроса на време, като на истинския изпит">⏱ Пробен изпит</button><button class="chip" data-quiz="wrong" title="Упражнявай само въпросите, на които си сгрешил" aria-pressed="'+s.wrongOnly+'">'+(s.wrongOnly?'Всички':'✗ Грешните')+'</button></div>';
   if(!q){s.section.innerHTML=html+'<div class="quiz-empty">'+(s.fixedAll?'Всички грешни са поправени ✓<br><small>Натисни „Всички“ горе, за да продължиш.</small>':'Няма въпроси за повторение ✓')+'</div>';return;}
   html+='<div class="quiz-meta"><button class="chip" data-quiz="prev" aria-label="Предишен въпрос">‹</button><select data-quiz-index aria-label="Номер на въпрос">'+s.bank.map((x,i)=>'<option value="'+i+'" '+(i===s.index?'selected':'')+'>'+(i+1)+'/'+s.bank.length+' · № '+x.id+'</option>').join('')+'</select><span class="quiz-count'+(q?.correct.length>1?' many':'')+'">'+(q?.correct.length>1?'Верни: '+q.correct.length+' – отбележи всички':'Един верен отговор')+'</span>'+(q?.correction?'<span class="quiz-fixed" title="Отговорът е поправен от учителя">✎ поправен</span>':'')+'<button class="chip" data-quiz="skip" aria-label="Пропусни въпроса">›</button></div><div class="quiz-body"><h2>'+esc(q.q)+'</h2>';
   if(q.video)html+='<video controls playsinline preload="metadata" class="quiz-media" src="'+esc(q.video)+'">Видеото не се поддържа.</video>';
   else if(q.image)html+='<a class="quiz-image" href="'+esc(q.image)+'" target="_blank" rel="noopener" aria-label="Отвори изображението в пълен размер"><img src="'+esc(q.image)+'" alt="Илюстрация към въпрос '+q.id+'" loading="lazy"></a>';
   html+='<div class="quiz-answers">'+q.options.map((a,i)=>'<button data-answer="'+i+'" aria-pressed="'+s.selected.has(i)+'" '+(s.checked?'disabled':'')+' class="quiz-answer '+(s.checked?(q.correct.includes(i)?'correct':s.selected.has(i)?'wrong':''):s.selected.has(i)?'selected':'')+'"><b>'+(s.checked&&q.correct.includes(i)?'✓':s.selected.has(i)?'●':'○')+'</b><span>'+esc(a)+'</span></button>').join('')+'</div></div>';
   const ok=window.PriorityRules.checkAnswers(q,s.selected);
   html+='<div class="quiz-footer"><div class="quiz-media-status" role="status">'+(q.image||q.video?'Зареждане на илюстрацията / видеото…':'')+'</div>'+(s.checked?'<div role="status" class="quiz-result '+(ok?'good':'bad')+'">'+(ok?'Вярно ✓':'Има грешка — верните са в зелено')+'</div>'+(ok?(q.correction?.note?'<div class="quiz-explain"><small>✎ Поправено от '+esc(q.correction.by||'учител')+': '+esc(q.correction.note)+'</small></div>':''):explain(q,s.selected,s.key)):'')+'<button class="btn" data-quiz="'+(s.checked?'next':'check')+'" '+(!s.checked&&(!s.selected.size||q.image||q.video)?'disabled':'')+'>'+(s.checked?'Следващ въпрос →':'Провери')+'</button><a class="quiz-source" href="'+esc(q.source)+'" target="_blank" rel="noopener">Източник: ИААА · '+esc(data.version)+'</a></div>';s.section.innerHTML=html;bindMedia(s,q);
 }
 document.addEventListener('click',ev=>{const nav=ev.target.closest('[data-tab]');if(!nav)return;const s=states[nav.dataset.tab];if(s){document.body.classList.add('pt-focused');if(!s.bank)load(s);}},true);
})();
