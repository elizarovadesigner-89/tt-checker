(() => {
 const root=document.documentElement, toggle=document.getElementById('theme'), drop=document.getElementById('drop'), list=document.getElementById('list');
 function theme(dark) {
  root.dataset.theme=dark?'dark':'light';
  toggle.setAttribute('aria-pressed',String(dark));
  toggle.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');
 }
 try {theme(localStorage.getItem('tt-theme')==='dark');} catch {theme(false);}
 toggle.addEventListener('click',()=> {const dark=root.dataset.theme!=='dark';theme(dark);try{localStorage.setItem('tt-theme',dark?'dark':'light')}catch{}});
 // Keep native upload behavior. Prevent drag-leave flicker while hovering inner elements.
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')&&!drop.contains(e.target))e.preventDefault()});
 document.addEventListener('drop',e=>{if(!drop.contains(e.target)&&e.dataTransfer?.types.includes('Files'))e.preventDefault()});
 drop.addEventListener('dragleave',e=> {if(e.relatedTarget&&drop.contains(e.relatedTarget))drop.classList.add('drag')});
 let timeout;function land(){clearTimeout(timeout);drop.classList.remove('landed');requestAnimationFrame(()=> {drop.classList.add('landed');timeout=setTimeout(()=>drop.classList.remove('landed'),500)})}
 document.addEventListener("tt:received",land);
 // The mascot is decorative and never intercepts input. Its eyes track mouse, touch and drag.
 document.getElementById("uploadIcon").addEventListener("click",()=>document.getElementById("files").click());
 const mascot=document.getElementById('mascot');
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 let mascotFrame=0, nextPoint=null, happyTimer, curiousTimer;
 function updateMascot(){
  mascotFrame=0;
  if(reducedMotion.matches||!nextPoint)return;
  const rect=mascot.getBoundingClientRect();
  const dx=nextPoint.x-(rect.left+rect.width*.40);
  const dy=nextPoint.y-(rect.top+rect.height*.61);
  const distance=Math.hypot(dx,dy);
  const reach=3*Math.min(1,distance/105);
  mascot.style.setProperty('--eye-x', (distance?dx/distance*reach:0).toFixed(2)+'px');
  mascot.style.setProperty('--eye-y', (distance?dy/distance*reach:0).toFixed(2)+'px');
  mascot.style.setProperty('--mascot-turn',clamp(dx/75,-6,6).toFixed(2)+'deg');
  mascot.style.setProperty('--mascot-x',clamp(dx/90,-4,4).toFixed(2)+'px');
 }
 function trackMascot(e){
  nextPoint={x:e.clientX,y:e.clientY};
  if(!mascotFrame&&!reducedMotion.matches)mascotFrame=requestAnimationFrame(updateMascot);
 }
 function restMascot(){
  nextPoint=null;
  mascot.style.setProperty('--eye-x','0px');
  mascot.style.setProperty('--eye-y','0px');
  mascot.style.setProperty('--mascot-turn','0deg');
  mascot.style.setProperty('--mascot-x','0px');
 }
 window.addEventListener('pointermove',trackMascot,{passive:true});
 window.addEventListener('pointerdown',trackMascot,{passive:true});
 document.addEventListener('dragover',trackMascot,{passive:true});
 document.documentElement.addEventListener('pointerleave',restMascot);
 window.addEventListener('blur',restMascot);
 function clearSmile(){
  clearTimeout(happyTimer);
  mascot.classList.remove('is-happy');
 }
 function happyMascot(e){
  clearSmile();
  if(!e.detail?.success)return;
  mascot.classList.add('is-happy');
  happyTimer=setTimeout(clearSmile,2600);
 }
 function curiousMascot(){
  clearTimeout(curiousTimer);
  mascot.classList.remove('is-curious');
  requestAnimationFrame(()=>{
   mascot.classList.add('is-curious');
   curiousTimer=setTimeout(()=>mascot.classList.remove('is-curious'),600);
  });
 }
 document.addEventListener('tt:received',curiousMascot);
 document.addEventListener('tt:invalidate',clearSmile);
 // The guide mirrors the existing workflow; it does not change validation.
 const guide=document.querySelector('.stepGuide');
 const items=Object.fromEntries([...guide.querySelectorAll('[data-step]')].map(el=>[el.dataset.step,el]));
 const brief=document.getElementById('brief'), report=document.getElementById('reports');
 function guideState(){
  items.brief.classList.toggle('has-content',!!brief.value.trim());
  items.files.classList.toggle('has-content',!!list.children.length);
  items.report.disabled=report.hidden;
  items.report.classList.toggle('has-content',!report.hidden);
  items.report.querySelector('small').textContent=report.hidden?'После проверки':'Отчёт готов';
 }
 function reveal(target){
  if(target===items.brief)brief.focus({preventScroll:true});
  if(target===items.files)document.getElementById('uploadIcon').focus({preventScroll:true});
  if(target===items.report)document.getElementById('reportTitle').focus({preventScroll:true});
  const section=target===items.brief?brief.closest('.card'):target===items.files?drop.closest('.card'):report;
  section.scrollIntoView({block:'start',behavior:reducedMotion.matches?'auto':'smooth'});
 }
 for(const item of Object.values(items))item.addEventListener('click',()=>reveal(item));
 brief.addEventListener('input',guideState);
 new MutationObserver(guideState).observe(list,{childList:true});
 new MutationObserver(guideState).observe(report,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('tt:invalidate',()=>queueMicrotask(guideState));
 document.addEventListener('tt:result',guideState);
 guideState();
 document.addEventListener('tt:result',happyMascot);
 // Typographic nonbreaking spaces in UI-generated copy, not filenames or source documents.
 const glue = value => value.replace(/(?<![\p{L}\p{N}])(?:а|в|во|и|к|ко|на|не|ни|но|о|об|от|до|за|из|по|под|над|при|про|без|для|с|со|у|через|или) (?=[\p{L}\p{N}])/giu, m => m.slice(0,-1)+'\u00a0');
 const typographicText = element => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const t=walker.currentNode;
   if(t.parentElement.closest('h3,.brieflines,textarea,select'))continue;
   const fixed=glue(t.data);if(fixed!==t.data)t.data=fixed;
  }
 };
 for(const el of document.querySelectorAll('.scopeGuide,.faq'))typographicText(el);
 for(const id of ['presetHint','parseMsg','msg','reportScope','result']){
  const element=document.getElementById(id);
  new MutationObserver(()=>typographicText(element)).observe(element,{childList:true,subtree:true,characterData:true});
 }

})();
