(() => {
  const rest=matchMedia('(prefers-reduced-motion: reduce)');
  const gs=window.gsap;
  if(document.documentElement.dataset.portfolioEntered==='true')arrive();
  else window.addEventListener('portfolio:entered',arrive,{once:true});
  function arrive(){
    if(!gs||rest.matches||!window.SplitText)return;
    for(const [i,node] of [...document.querySelectorAll('[data-split]')].entries()){
      const split=SplitText.create(node,{type:'chars',aria:'none',charsClass:'front-letter'});
      gs.fromTo(split.chars,{yPercent:40,rotation:i?3:-4,opacity:.35,filter:'blur(2px)'},{yPercent:0,rotation:0,opacity:1,filter:'blur(0px)',stagger:.045,duration:.38,ease:'expo.out',delay:i*.08,clearProps:'filter,transform,opacity'});
    }
  }
  const meta=document.querySelector('.cover-title-meta [lang]');
  let running=false;
  function scramble(){
    if(rest.matches||running)return;
    running=true;const label='PORTFOLIO / 2026',alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',start=performance.now();
    function tick(now){const p=(now-start)/350;meta.textContent=[...label].map((c,i)=>c===' '||c==='/'||i<label.length*p?c:alphabet[Math.floor(Math.random()*alphabet.length)]).join('');if(p<1)requestAnimationFrame(tick);else{meta.textContent=label;running=false;}}
    requestAnimationFrame(tick);
  }
  document.querySelector('.cover-copy').addEventListener('pointerenter',scramble);
  const stage=document.querySelector('.portrait-stage'),trigger=stage.querySelector('.portrait-trigger');
  const menu=stage.querySelector('.portrait-directory'), show=document.querySelector('[data-show-directory]');
  let opened=false, timer, hoverTimer, ignoreHover=false, focusReturn=trigger, input='mouse';
  function expanded(value){
    show.setAttribute('aria-expanded',String(value));
    trigger.setAttribute('aria-expanded',String(value));
    trigger.tabIndex=value?-1:0;
  }
  function openMenu(x,y,method,opener=trigger){
    input=method;focusReturn=opener;
    if(opened){
      if(method==='keyboard'&&!menu.inert)menu.querySelector('a').focus({preventScroll:true});
      return;
    }
    opened=true;expanded(true);
    const engine=window.portfolioPortrait;
    const animate=!!engine&&!rest.matches;
    stage.classList.toggle('static-burst',!animate);
    stage.classList.add('is-open');
    engine?.burst(x,y);
    clearTimeout(timer);
    timer=setTimeout(()=>{
      menu.inert=false;menu.setAttribute('aria-hidden','false');stage.classList.add('show-directory');
      if(input==='keyboard')menu.querySelector('a').focus({preventScroll:true});
    },animate?300:0);
  }
  function resetMenu(restoreFocus=false,blockHover=false){
    if(!opened)return;
    clearTimeout(timer);clearTimeout(hoverTimer);opened=false;ignoreHover=blockHover&&stage.matches(':hover');
    menu.inert=true;menu.setAttribute('aria-hidden','true');expanded(false);
    stage.classList.remove('is-open','show-directory','static-burst');
    window.portfolioPortrait?.reset();
    if(restoreFocus)focusReturn.focus({preventScroll:true});
  }
  function centerOpen(ev){
    ev.preventDefault();const r=trigger.getBoundingClientRect();
    const method=ev.detail===0?'keyboard':ev.pointerType==='touch'||matchMedia('(hover: none)').matches?'touch':'mouse';
    openMenu(ev.clientX||r.x+r.width*.55,ev.clientY||r.y+r.height*.45,method,ev.currentTarget);
  }
  expanded(false);
  trigger.addEventListener('pointerenter',e=>{
    if(opened||ignoreHover||e.pointerType!=='mouse'||document.documentElement.dataset.portfolioEntered!=='true')return;
    const x=e.clientX,y=e.clientY;hoverTimer=setTimeout(()=>openMenu(x,y,'mouse'),90);
  });
  trigger.addEventListener('pointerleave',()=>clearTimeout(hoverTimer));
  stage.addEventListener('pointerleave',e=>{
    if(e.pointerType!=='mouse')return;
    clearTimeout(hoverTimer);ignoreHover=false;
    if(input==='mouse')resetMenu();
  });
  trigger.addEventListener('pointermove',e=>{if(!opened)window.portfolioPortrait?.move(e.clientX,e.clientY);});
  trigger.addEventListener('click',centerOpen);show.addEventListener('click',centerOpen);
  stage.querySelector('[data-reset-portrait]').addEventListener('click',e=>resetMenu(e.detail===0,true));
  menu.addEventListener('focusout',e=>{
    if(input==='keyboard'&&e.relatedTarget&&!stage.contains(e.relatedTarget))resetMenu();
  });
  document.addEventListener('keydown',e=>{
    if(!opened||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape')resetMenu(true,true);
    else if(e.key==='Tab'&&menu.contains(document.activeElement))input='keyboard';
  });
  for(const p of document.querySelectorAll('.about-copy>p')) {
    p.classList.add('native-line');
    if(window.SplitText&&!rest.matches)SplitText.create(p,{type:'lines',autoSplit:true,linesClass:'native-line'});
    p.classList.remove('native-line');
  }
})();
