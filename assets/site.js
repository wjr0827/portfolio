(() => {
  const entry = document.currentScript;
  if (!entry?.src) return;
  if (!document.querySelector("link[data-portfolio-controls]")) {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = new URL("controls.css", entry.src).href;
    stylesheet.setAttribute("data-portfolio-controls", "");
    document.head.append(stylesheet);
  }
  if (!document.querySelector("script[data-control-motion]")) {
    const motion = document.createElement("script");
    motion.src = new URL("control-motion.js",entry.src).href;
    motion.setAttribute("data-control-motion","");
    document.head.append(motion);
  }
  if (document.querySelector("script[data-portfolio-trail]")) return;
  const trail = document.createElement("script");
  trail.src = new URL("cursor-trail.js", entry.src).href;
  trail.setAttribute("data-portfolio-trail", "");
  document.head.append(trail);
})();

(() => {
  'use strict';
  const header = document.querySelector('[data-site-header]');
  const footer = document.querySelector('[data-site-footer]');
  if (!header || !footer) return;
  const prefix = header.dataset.root || '';
  const home = document.body.classList.contains('front') ? '' : prefix + 'index.html';
  const paths = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    cross:'<path d="m6 6 12 12M18 6 6 18"/>', menu:'<path d="M3 8h18M3 16h18"/>',
    arrow:'<path d="M6 18 18 6M7 6h11v11"/>', back:'<path d="M12 20V4m-7 7 7-7 7 7"/>'
  };
  const icon = key => '<svg viewBox="0 0 24 24" class="site-icon" aria-hidden="true">'+paths[key]+'</svg>';
  const links = '<a href="'+home+'#entries">作品索引</a><a href="'+prefix+'resume.html">个人简历</a><a href="#contact">联系</a>';
  header.innerHTML='<a class="site-skip" href="#main">跳到正文</a><div class="site-progress" aria-hidden="true"></div><header class="site-nav"><div class="site-wrap"><a class="site-brand" href="'+prefix+'index.html" aria-label="王嘉睿，作品集首页"><img class="site-monogram" src="'+prefix+'assets/mark.svg" alt=""><span class="site-brand-cn">王嘉睿</span><span class="site-brand-sub">PORTFOLIO</span></a><nav class="site-navlinks" aria-label="主导航">'+links+'</nav><button class="site-tool" id="site-find" aria-label="搜索作品" title="搜索作品">'+icon('search')+'</button><button class="site-menu-toggle" aria-label="打开主菜单" aria-expanded="false" aria-controls="mobile-navigation">'+icon('menu')+'</button></div><nav class="site-mobile" id="mobile-navigation" aria-label="手机导航" hidden>'+links+'</nav></header>';
  const menu = header.querySelector('.site-mobile'), toggle = header.querySelector('.site-menu-toggle');
  function menuState(open) {
    menu.hidden=!open; toggle.setAttribute('aria-expanded',open); toggle.setAttribute('aria-label',open?'关闭主菜单':'打开主菜单'); toggle.innerHTML=icon(open?'cross':'menu');
  }
  toggle.addEventListener('click',()=>menuState(menu.hidden));
  menu.addEventListener('click',()=>menuState(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){menuState(false);toggle.focus();}});

  footer.innerHTML='<footer class="site-foot" id="contact"><div class="site-wrap"><div class="site-foot-grid"><div class="site-foot-contact"><h2>联系王嘉睿</h2><a href="mailto:13391733827@163.com">13391733827@163.com</a><a href="tel:13391733827">13391733827</a></div><div class="site-foot-actions"><button class="site-foot-action" data-message>合作与约稿 '+icon('arrow')+'</button><button class="site-foot-action" data-top>回到顶部 '+icon('back')+'</button></div></div><div class="site-foot-base"><span>王嘉睿 · 作品集 2026</span><span>海南 · 三亚</span></div></div></footer>';
  const drawer=document.createElement('dialog');drawer.className='site-drawer';drawer.setAttribute('aria-labelledby','site-search-title');drawer.dataset.lenisPrevent='';
  drawer.innerHTML='<div class="site-drawer-head"><h2 id="site-search-title">搜索作品</h2><button class="site-close" aria-label="关闭搜索">'+icon('cross')+'</button></div><label class="site-searchline">'+icon('search')+'<input type="search" aria-label="搜索作品名称或分类" placeholder="输入作品、分类或关键词" autocomplete="off"></label><div class="site-results" aria-live="polite"></div>';
  document.body.append(drawer);
  const formDialog=document.createElement('dialog');formDialog.className='site-drawer';formDialog.setAttribute('aria-labelledby','site-message-title');formDialog.dataset.lenisPrevent='';
  formDialog.innerHTML='<div class="site-drawer-head"><h2 id="site-message-title">合作与约稿</h2><button class="site-close" aria-label="关闭留言">'+icon('cross')+'</button></div><form class="site-msg"><label>称呼<input autocomplete="name" name="name" maxlength="40"></label><label>微信 / 邮箱 / 电话（必填）<input required name="contact" maxlength="120"></label><label>想聊什么，或者想问哪个项目<textarea name="body" rows="3" maxlength="800"></textarea></label><p class="site-msg-status" role="status">只用于回复你，不会公开。</p><button type="submit">发送</button></form>';
  document.body.append(formDialog);
  for(const el of [drawer,formDialog]){
    el.querySelector('.site-close').addEventListener('click',()=>el.close());
    el.addEventListener('click',e=>{if(e.target===el&&!(e.clientX>=el.getBoundingClientRect().left&&e.clientX<=el.getBoundingClientRect().right&&e.clientY>=el.getBoundingClientRect().top&&e.clientY<=el.getBoundingClientRect().bottom))el.close();});
  }
  const catalogue=window.portfolioCatalogue||[];
  const search=drawer.querySelector('input'), results=drawer.querySelector('.site-results');
  function suggest(){
    const query=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=catalogue.filter(item=>query.every(token=>item.join(' ').toLowerCase().includes(token))).slice(0,query.length?15:6);
    results.replaceChildren();
    if(!matches.length){const p=document.createElement('p');p.textContent='暂时没找到。换个作品名，或试试「影像」「游戏」「素描」。';results.append(p);return;}
    for(const [name,url,group] of matches){const a=document.createElement('a');a.href=prefix+url;a.textContent=name;const aside=document.createElement('span'),small=document.createElement('small');small.textContent=group;aside.append(small);aside.insertAdjacentHTML('beforeend',icon('arrow'));a.append(aside);results.append(a);}
  }
  function openSearch(){if(drawer.open||document.querySelector('dialog[open]'))return;menuState(false);search.value='';suggest();drawer.showModal();search.focus();}
  header.querySelector('#site-find').addEventListener('click',openSearch);
  search.addEventListener('input',suggest);results.addEventListener('click',()=>drawer.close());
  search.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus();}if(e.key==='Enter')results.querySelector('a')?.click();});
  document.addEventListener('keydown',e=>{const editing=e.target.closest?.('input,textarea,select,[contenteditable=true]');if((e.key==='/'&&!editing)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){if(!document.querySelector('dialog[open]')){e.preventDefault();openSearch();}}});
  footer.querySelector('[data-message]').addEventListener('click',()=>formDialog.showModal());
  const form=formDialog.querySelector('form'), status=form.querySelector('[role=status]'), send=form.querySelector('[type=submit]');
  let sdk;
  function loadCloud(){
    if(!sdk)sdk=new Promise((resolve,reject)=>{
      const el=document.createElement('script');let settled=false;
      const finish=(fn,val)=>{if(settled)return;settled=true;clearTimeout(timer);fn(val);};
      const timer=setTimeout(()=>{el.remove();finish(reject,new Error('timeout'));},7000);
      el.src='https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
      el.onload=()=>{try{finish(resolve,window.WorkBuddyCloud.createWorkBuddyCloud(window.portfolioCloud));}catch(err){finish(reject,err);}};
      el.onerror=()=>finish(reject,new Error('network'));document.head.append(el);
    }).catch(err=>{sdk=null;throw err;});return sdk;
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(send.disabled)return;
    const data=new FormData(form),contact=data.get('contact').trim();
    if(!contact){status.textContent='留个联系方式，我才回得去。';form.elements.contact.focus();return;}
    send.disabled=true;status.textContent='发送中…';
    try{
      const cloud=await loadCloud();
      const res=await cloud.database.from('messages').insert({name:data.get('name').trim()||null,contact,body:data.get('body').trim()||null,topic:'合作洽谈',from_page:'index'});
      if(res?.error)throw new Error('send');
      status.textContent='收到了，我会尽快回你。';form.reset();
    }catch{status.innerHTML='没发出去。可以重试，或<a href="mailto:13391733827@163.com">直接发邮件</a>。';}
    finally{send.disabled=false;}
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(window.Lenis&&window.gsap&&matchMedia('(pointer:fine)').matches&&!reduced.matches){
    const lenis=new Lenis({autoRaf:false,duration:.75,anchors:true,allowNestedScroll:true,prevent:n=>!!n.closest?.('dialog,[data-lenis-prevent]')});
    window.portfolioLenis=lenis;lenis.on('scroll',()=>window.ScrollTrigger?.update());
    gsap.ticker.add(t=>lenis.raf(t*1000));
    const restart=()=>{if(document.querySelector('dialog[open]'))lenis.stop();else lenis.start();};
    new MutationObserver(records=>{if(records.some(r=>r.target.tagName==='DIALOG'))restart();}).observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true});
    reduced.addEventListener('change',()=>{if(reduced.matches){lenis.destroy();window.portfolioLenis=null;}});
  }
  footer.querySelector('[data-top]').addEventListener('click',()=>{if(window.portfolioLenis)window.portfolioLenis.scrollTo(0);else window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});});
})();
