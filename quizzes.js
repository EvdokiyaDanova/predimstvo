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
   section.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
     if(b.dataset.answer!=null&&!s.checked){const i=+b.dataset.answer;s.selected.has(i)?s.selected.delete(i):s.selected.add(i);paintChoices(s);}
     if(b.dataset.quiz==='check'&&!s.checked&&s.selected.size&&s.mediaReady){const q=s.bank[s.index],ok=window.PriorityRules.checkAnswers(q,s.selected);s.checked=true;s.session++;const h=saved[key]||(saved[key]={});const old=h[q.id]||{attempts:0,correct:0};h[q.id]={attempts:old.attempts+1,correct:old.correct+(ok?1:0),last:ok,date:new Date().toISOString()};persist();draw(s);}
     if(b.dataset.quiz==='next'){const q=s.bank[s.index];if(s.wrongOnly&&q&&saved[key]?.[q.id]?.last===true){s.bank=s.bank.filter(x=>x!==q);s.fixedAll=!s.bank.length;s.index=s.bank.length?s.index%s.bank.length:0;}else s.index=(s.index+1)%s.bank.length;reset(s);}
     if(b.dataset.quiz==='skip'||b.dataset.quiz==='prev'){s.index=(s.index+(b.dataset.quiz==='prev'?-1:1)+s.bank.length)%s.bank.length;reset(s);}
     if(b.dataset.quiz==='retry')load(s);
     if(b.dataset.quiz==='wrong'){s.wrongOnly=!s.wrongOnly;setBank(s);}
     if(b.dataset.quiz==='stats'){const h=Object.values(saved[key]||{}),attempts=h.reduce((a,x)=>a+x.attempts,0),right=h.reduce((a,x)=>a+x.correct,0);modal.innerHTML='<h3>'+s.title+' · напредък</h3><p>Различни въпроси: <b>'+h.length+'</b></p><p>Верни отговори: <b>'+right+'/'+attempts+'</b> ('+(attempts?Math.round(right/attempts*100):0)+'%)</p><p>Остават за повторение: <b>'+h.filter(x=>!x.last).length+'</b></p><p class="small">Статистиката се пази в този браузър.</p><button class="btn" data-close-quiz>Затвори</button>';modal.showModal();}
   });
 }
 modal.addEventListener('click',e=>{if(e.target.closest('[data-close-quiz]'))modal.close();});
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
   current(){const s=Object.values(states).find(x=>!x.section.hidden);return s&&s.bank?{key:s.key,q:s.bank[s.index]}:null;}
 };
 // Обяснение след грешка: текст от explanations.js, иначе верните отговори; плюс бележка от корекция.
 function explain(q,sel,sec){
   const n=q.correct.length,list=q.correct.map(i=>'„'+esc(q.options[i])+'“').join(', '),hit=q.correct.filter(i=>sel.has(i)).length,wrong=[...sel].filter(i=>!q.correct.includes(i)).length;
   const why=(window.PR_EXPLAIN||{})[q.id];
   let h='<div class="quiz-explain"><b>Защо?</b> '+(why?esc(why):(n>1?'Верните отговори са: ':'Верният отговор е: ')+list+'.');
   if(n>1)h+='<br><small>Тук има '+n+' верни отговора. Отбелязал си '+hit+' от тях'+(wrong?' и '+wrong+' грешн'+(wrong>1?'и':'о'):'')+'. Въпросът е верен само когато са отбелязани всички верни и нищо друго.</small>';
   if(q.correction?.note)h+='<br><small>Бележка от '+esc(q.correction.by||'учител')+': '+esc(q.correction.note)+'</small>';
   if(window.PRTheory)h+='<button class="quiz-theory" data-theory="'+PRTheory.topicFor(q,sec)+'">📖 Прочети теорията по темата</button>';
   return h+'</div>';
 }
 function draw(s){
   if(!s.bank)return;const q=s.bank[s.index],h=saved[s.key]||{},done=Object.keys(h).length;
   let html='<div class="quiz-toolbar"><b>'+s.title+'</b>'+(q?'<button class="chip staff-only" data-report="question:'+q.id+'" aria-label="Отбележи грешка във въпроса" title="Поправи верния отговор или подай сигнал">✎ Поправи</button><button class="chip student-only" data-ask="question:'+q.id+'" aria-label="Задай въпрос на учителя" title="Задай въпрос на учителя">💬 Питай учителя</button>':'')+'<button class="chip" data-quiz="stats" aria-label="Статистика за '+s.title+'">📊 '+done+'</button>'+(window.PRTheory?'<button class="chip" data-theory="'+PRTheory.topicFor(q,s.key)+'" aria-label="Теория">📖 Теория</button>':'')+'<button class="chip" data-quiz="wrong" aria-pressed="'+s.wrongOnly+'">'+(s.wrongOnly?'Всички въпроси':'Само грешните')+'</button></div>';
   if(!q){s.section.innerHTML=html+'<div class="quiz-empty">'+(s.fixedAll?'Всички грешни са поправени ✓<br><small>Натисни „Всички въпроси“, за да продължиш.</small>':'Няма въпроси за повторение ✓')+'</div>';return;}
   html+='<div class="quiz-meta"><button class="chip" data-quiz="prev" aria-label="Предишен въпрос">‹</button><select data-quiz-index aria-label="Номер на въпрос">'+s.bank.map((x,i)=>'<option value="'+i+'" '+(i===s.index?'selected':'')+'>'+(i+1)+'/'+s.bank.length+' · № '+x.id+'</option>').join('')+'</select><span class="quiz-count'+(q?.correct.length>1?' many':'')+'">'+(q?.correct.length>1?'Верни: '+q.correct.length+' – отбележи всички':'Един верен отговор')+'</span>'+(q?.correction?'<span class="quiz-fixed" title="Отговорът е поправен от учителя">✎ поправен</span>':'')+'<button class="chip" data-quiz="skip" aria-label="Пропусни въпроса">›</button></div><div class="quiz-body"><h2>'+esc(q.q)+'</h2>';
   if(q.video)html+='<video controls playsinline preload="metadata" class="quiz-media" src="'+esc(q.video)+'">Видеото не се поддържа.</video>';
   else if(q.image)html+='<a class="quiz-image" href="'+esc(q.image)+'" target="_blank" rel="noopener" aria-label="Отвори изображението в пълен размер"><img src="'+esc(q.image)+'" alt="Илюстрация към въпрос '+q.id+'" loading="lazy"></a>';
   html+='<div class="quiz-answers">'+q.options.map((a,i)=>'<button data-answer="'+i+'" aria-pressed="'+s.selected.has(i)+'" '+(s.checked?'disabled':'')+' class="quiz-answer '+(s.checked?(q.correct.includes(i)?'correct':s.selected.has(i)?'wrong':''):s.selected.has(i)?'selected':'')+'"><b>'+(s.checked&&q.correct.includes(i)?'✓':s.selected.has(i)?'●':'○')+'</b><span>'+esc(a)+'</span></button>').join('')+'</div></div>';
   const ok=window.PriorityRules.checkAnswers(q,s.selected);
   html+='<div class="quiz-footer"><div class="quiz-media-status" role="status">'+(q.image||q.video?'Зареждане на илюстрацията / видеото…':'')+'</div>'+(s.checked?'<div role="status" class="quiz-result '+(ok?'good':'bad')+'">'+(ok?'Вярно ✓':'Има грешка — верните са в зелено')+'</div>'+(ok?(q.correction?.note?'<div class="quiz-explain"><small>✎ Поправено от '+esc(q.correction.by||'учител')+': '+esc(q.correction.note)+'</small></div>':''):explain(q,s.selected,s.key)):'')+'<button class="btn" data-quiz="'+(s.checked?'next':'check')+'" '+(!s.checked&&(!s.selected.size||q.image||q.video)?'disabled':'')+'>'+(s.checked?'Следващ въпрос →':'Провери')+'</button><a class="quiz-source" href="'+esc(q.source)+'" target="_blank" rel="noopener">Източник: ИААА · '+esc(data.version)+'</a></div>';s.section.innerHTML=html;bindMedia(s,q);
 }
 document.addEventListener('click',ev=>{const nav=ev.target.closest('[data-tab]');if(!nav)return;const s=states[nav.dataset.tab];if(s){document.body.classList.add('pt-focused');if(!s.bank)load(s);}},true);
})();
