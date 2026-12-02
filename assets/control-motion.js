/* Delegated control feedback. Original labels, click handling and focus stay on the control. */
(() => {
  "use strict";
  const root = document.documentElement;
  if (root.hasAttribute("data-control-motion")) return;
  root.setAttribute("data-control-motion","");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = 'a[href],button,summary,input[type="button"],input[type="submit"],[role="button"],[role="tab"]';
  const sparks = new Set();
  let active = null;
  let pressed = null;
  let lastActivation = null;
  let lastPointer = null;
  let queued = 0;
  const magnets = new Map();
  const radius = 54;
  let magneticFrame = 0;
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  const pick = node => {
    const el=node?.closest?.(selector);
    return el && !el.matches(':disabled,[aria-disabled="true"]') && !el.closest('[inert],[hidden],[contenteditable="true"],.cm-effect') ? el : null;
  };
  function make(tag, className) {
    const node=document.createElement(tag);
    node.className=className;
    return node;
  }
  function host(el) {return el.closest("dialog[open]") || document.body;}
  function routeState(el,phase,x,y,timeMs=performance.now()){
    if(!el?.matches(".arch-route"))return;
    const bounds=magnets.get(el)?.bounds || el.getBoundingClientRect();
    const u=Number.isFinite(x)?clamp((x-bounds.left)/bounds.width,0,1):.5;
    const v=Number.isFinite(y)?clamp((y-bounds.top)/bounds.height,0,1):.5;
    if(phase==='leave')el.removeAttribute('data-route-active');
    else if(phase!=='release')el.setAttribute('data-route-active','');
    el.dispatchEvent(new CustomEvent("portfolio:route-feedback",{bubbles:true,detail:{phase,x:u,y:v,timeMs}}));
  }
  function distanceFrom(rect,x,y){
    return Math.hypot(x-clamp(x,rect.left,rect.right),y-clamp(y,rect.top,rect.bottom));
  }
  function trackLabels(owner){
    const labels=new Set();
    const observer=new MutationObserver(wrap);
    function wrap(){
      observer.disconnect();
      const walker=document.createTreeWalker(owner,NodeFilter.SHOW_TEXT),nodes=[];
      while(walker.nextNode()){
        const node=walker.currentNode;
        if(node.data.trim()&&!node.parentElement.closest('[data-cm-label],svg,[aria-hidden="true"],[hidden],script,style'))nodes.push(node);
      }
      for(const node of nodes){
        const label=document.createElement('cm-label');
        label.setAttribute('data-cm-label','');
        node.replaceWith(label);label.append(node);labels.add(label);
      }
      for(const label of labels)if(!owner.contains(label))labels.delete(label);
      // Some controls replace their text on click while the mouse stays over them.
      observer.observe(owner,{childList:true,subtree:true});
    }
    wrap();
    return ()=>{
      observer.disconnect();
      for(const label of labels)if(owner.contains(label))label.replaceWith(...label.childNodes);
    };
  }
  function nearest(x,y,target) {
    const exact=pick(target);
    if (exact || target?.closest?.("input,textarea,iframe,video,[contenteditable=true]")) return exact;
    const parent=target?.closest?.("dialog[open]") || document.body;
    let result=null, shortest=radius;
    for (const el of parent.querySelectorAll(selector)) {
      if(!pick(el))continue;
      const r=magnets.get(el)?.bounds || el.getBoundingClientRect();
      if(r.width<2 || r.height<2 || x<r.left-radius || x>r.right+radius || y<r.top-radius || y>r.bottom+radius)continue;
      const distance=distanceFrom(r,x,y);
      // A small dead band in the gap prevents neighboring keys from flapping.
      const ranking=distance-(active?.owner===el?5:0);
      if(distance>radius || ranking>=shortest)continue;
      const front=document.elementFromPoint(clamp(x,r.left+1,r.right-1),clamp(y,r.top+1,r.bottom-1));
      if(!el.contains(front))continue;
      shortest=ranking;result=el;
    }
    return result;
  }
  function eraseMagnet(m){
    m.dropLabels?.();
    m.owner.style.removeProperty("--cm-label-x");m.owner.style.removeProperty("--cm-label-y");
    m.hit?.remove();
    m.body.removeAttribute("data-cm-magnet");
    if(active?.body!==m.body){
      m.body.removeAttribute("data-cm-body");
      m.body.style.removeProperty("--cm-rx");m.body.style.removeProperty("--cm-ry");
    }
    m.owner.removeAttribute("data-cm-anchor");
    for(const p of ["--cm-mx","--cm-my","--cm-inverse-x","--cm-inverse-y"])m.body.style.removeProperty(p);
    if(m.isRoute){
      m.owner.style.removeProperty("--route-magnet-x");m.owner.style.removeProperty("--route-magnet-y");
      m.owner.style.removeProperty("--route-tilt");
      m.owner.dispatchEvent(new CustomEvent("portfolio:route-feedback",{bubbles:true,detail:{phase:"magnet",magneticX:0,magneticY:0,strength:0,timeMs:performance.now()}}));
    }
    magnets.delete(m.owner);
  }
  function spring(now){
    magneticFrame=0;
    for(const m of magnets.values()){
      const dt=clamp((now-m.previousTime)/1000,0,.3);
      m.previousTime=now;
      const stiffness=m.returning?465:560, damping=m.returning?19.5:38;
      // Integrate elapsed wall time even when the renderer skips animation frames.
      const substeps=Math.max(1,Math.ceil(dt*180)),step=dt/substeps;
      for(let i=0;i<substeps;i++){
        m.vx+=(stiffness*(m.tx-m.x)-damping*m.vx)*step;
        m.vy+=(stiffness*(m.ty-m.y)-damping*m.vy)*step;
        m.x+=m.vx*step;m.y+=m.vy*step;
      }
      const settled=Math.abs(m.tx-m.x)+Math.abs(m.ty-m.y)<.045 && Math.abs(m.vx)+Math.abs(m.vy)<.75;
      if(settled){m.x=m.tx;m.y=m.ty;m.vx=m.vy=0;}
      const dx=m.x.toFixed(2)+"px",dy=m.y.toFixed(2)+"px";
      if(m.dropLabels){
        m.owner.style.setProperty("--cm-label-x",(m.x*.42).toFixed(2)+"px");
        m.owner.style.setProperty("--cm-label-y",(m.y*.30).toFixed(2)+"px");
      }
      if(m.isRoute){
        m.owner.style.setProperty("--route-magnet-x",dx);m.owner.style.setProperty("--route-magnet-y",dy);
        if(fallbackRoute(m.owner)){
          const angle=Math.hypot(m.x,m.y)*.26;
          m.owner.style.setProperty("--route-tilt",angle>.002?[(-m.y).toFixed(3),m.x.toFixed(3),0,angle.toFixed(3)+"deg"].join(" "):"none");
        }
        m.owner.dispatchEvent(new CustomEvent("portfolio:route-feedback",{bubbles:true,detail:{phase:"magnet",magneticX:m.x,magneticY:m.y,strength:clamp(Math.hypot(m.x,m.y)/m.limit,0,1),timeMs:now}}));
      }else{
        m.body.style.setProperty("--cm-mx",dx);m.body.style.setProperty("--cm-my",dy);
        m.body.style.setProperty("--cm-inverse-x",(-m.x).toFixed(2)+"px");m.body.style.setProperty("--cm-inverse-y",(-m.y).toFixed(2)+"px");
        const rx=(-m.y/m.limit*4.5).toFixed(2)+"deg",ry=(m.x/m.limit*5).toFixed(2)+"deg";
        m.body.style.setProperty("--cm-rx",rx);m.body.style.setProperty("--cm-ry",ry);
        if(active?.owner===m.owner && !active.isPlate){
          active.layer.style.translate=dx+" "+dy;
          active.layer.style.transform="perspective(420px) rotateX("+rx+") rotateY("+ry+")";
        }
      }
      if(settled&&m.returning)eraseMagnet(m);
      else if(!settled&&!magneticFrame)magneticFrame=requestAnimationFrame(spring);
    }
  }
  function pull(s,x,y,mouse){
    let m=magnets.get(s.owner);
    if(!m){
      const bounds=s.owner.getBoundingClientRect();
      const body=s.body,isRoute=s.isRoute;
      const compact=body.offsetWidth || bounds.width;
      m={owner:s.owner,body,isRoute,bounds,limit:isRoute?16:s.isPlate?5:clamp(10+(compact-44)*.065,10,17),x:0,y:0,vx:0,vy:0,previousTime:performance.now()};
      if(!isRoute && body.hasAttribute("data-cm-body"))body.setAttribute("data-cm-magnet","");
      const movingOwner=body===s.owner && body.hasAttribute("data-cm-magnet") ||
        isRoute && s.owner.parentElement?.dataset.volume!=="ready";
      if(movingOwner && s.owner instanceof HTMLElement && !s.owner.matches("input")){
        if(getComputedStyle(s.owner).position==="static")s.owner.setAttribute("data-cm-anchor","");
        m.hit=make("span","cm-stable-hit");m.hit.setAttribute("aria-hidden","true");s.owner.append(m.hit);
      }
      magnets.set(s.owner,m);
    }
    if(mouse&&!m.isRoute&&!m.dropLabels)m.dropLabels=trackLabels(s.owner);
    let nx=(x-m.bounds.left-m.bounds.width/2)/Math.max(1,m.bounds.width/2);
    let ny=(y-m.bounds.top-m.bounds.height/2)/Math.max(1,m.bounds.height/2);
    const norm=Math.max(1,Math.hypot(nx,ny));nx/=norm;ny/=norm;
    const weight=clamp((radius-distanceFrom(m.bounds,x,y))/radius,0,1)**.48;
    if(!magneticFrame)m.previousTime=performance.now();
    if(m.hit && !m.hit.isConnected)s.owner.append(m.hit);
    m.tx=nx*m.limit*weight;m.ty=ny*m.limit*weight;
    m.returning=false;
    if(!magneticFrame)magneticFrame=requestAnimationFrame(spring);
  }
  function returnMagnet(owner,instant=false){
    const m=magnets.get(owner);if(!m)return;
    if(instant){eraseMagnet(m);return;}
    m.returning=true;m.tx=m.ty=0;m.previousTime=performance.now();
    if(!magneticFrame)magneticFrame=requestAnimationFrame(spring);
  }
  function fallbackRoute(el){
    return el.matches(".arch-route") && el.parentElement?.dataset.volume!=="ready";
  }
  function surface(el) {
    if(fallbackRoute(el))return el;
    const delegates=[
      [".arch-route",".arch-route-arrow"],[".social-plate",".social-plate-arrow"],[".arch-media-open",".arch-zoom"],
      [".arch-contact-frame","span svg"],[".portrait-trigger","span"],
      [".case-next,.sd-next,.arch-next","svg:last-child"],[".case-chapter>summary",".case-toggle"]
    ];
    for (const [match,child] of delegates) {
      if (el.matches(match)) return el.querySelector(child) || el;
    }
    return el;
  }
  function placement(surface,el) {
    let {x,y,width,height}=surface.getBoundingClientRect();
    // The image button's visual affordance is its bottom-right CSS badge.
    if (el.matches(".case-img-btn") || width>360 && surface===el && height>110 && !el.matches(".pd-folder,.arch-route")) {
      x+=width-42;y+=height-42;width=height=34;
    }
    return {x,y,width,height};
  }
  function platePoint(owner,body,x,y){
    const plate=owner.getBoundingClientRect(),badge=body.getBoundingClientRect();
    let dx=(x-plate.left)/plate.width*2-1,dy=(y-plate.top)/plate.height*2-1;
    const bx=(x-badge.left)/badge.width*2-1,by=(y-badge.top)/badge.height*2-1;
    // Blend into the physical contact point as the pointer approaches the round button.
    const blend=clamp(2-Math.hypot(bx,by),0,1);
    dx=dx*(1-blend)+bx*blend;dy=dy*(1-blend)+by*blend;
    const scale=.42/Math.max(1,Math.hypot(dx,dy));
    return {left:(.5+dx*scale)*100+"%",top:(.5+dy*scale)*100+"%"};
  }
  function release(force=false,preserveRoute=false,preserveMagnet=false) {
    if(!active)return;
    const previous=active;
    active=null;
    if(!preserveMagnet)returnMagnet(previous.owner,force===true);
    if(!preserveRoute)routeState(previous.owner,"leave");
    const finish=()=>{
      previous.layer.remove();
      if(active?.body===previous.body||magnets.has(previous.owner))return;
      previous.body.removeAttribute("data-cm-body");
      for(const property of ["--cm-rx","--cm-ry"]) previous.body.style.removeProperty(property);
    };
    const wait=(previous.holdUntil || 0)-performance.now();
    if(force!==true && wait>0)setTimeout(finish,wait);else finish();
  }
  function activate(owner,x,y,focus=false,mouse=false) {
    if(reduce.matches || !owner || !owner.isConnected){release();return;}
    if(active?.owner===owner && (!active.isRoute||active.body===surface(owner))){update(x,y,mouse);routeState(owner,"move",x,y);return;}
    release();
    const body=surface(owner);
    const rect=placement(body,owner);
    if(rect.width<2 || rect.height<2) return;
    const layer=make("span","cm-live cm-effect");
    layer.setAttribute("aria-hidden","true");
    const vx=(x-rect.x-rect.width/2)/Math.max(rect.width/2,1);
    const vy=(y-rect.y-rect.height/2)/Math.max(rect.height/2,1);
    layer.dataset.direction= Math.abs(vx)>Math.abs(vy)?(vx>0?"right":"left"):(vy>0?"bottom":"top");
    Object.assign(layer.style,{left:rect.x+"px",top:rect.y+"px",width:rect.width+"px",height:rect.height+"px",borderRadius:getComputedStyle(body).borderRadius || "6px"});
    const light=make("i","cm-light");
    const shine=make("i","cm-shine");
    const fill=make("i","cm-fill");
    layer.append(fill,light,shine);
    const isRoute=owner.matches(".arch-route");
    const isPlate=owner.matches(".social-plate");
    if(isRoute){
      layer.classList.add("cm-route-local");
      if(body===owner)layer.classList.add("cm-route-surface");
      Object.assign(layer.style,{inset:"0",width:"100%",height:"100%"});
      body.append(layer);
      routeState(owner,"enter",x,y);
    } else if(isPlate){
      const point=platePoint(owner,body,x,y),vx=parseFloat(point.left)-50,vy=parseFloat(point.top)-50;
      layer.dataset.direction=Math.abs(vx)>Math.abs(vy)?(vx>0?"right":"left"):(vy>0?"bottom":"top");
      layer.classList.add("cm-plate-local");
      Object.assign(layer.style,{inset:"0",width:"100%",height:"100%"});
      body.append(layer);body.setAttribute("data-cm-body","");
    } else {
      host(owner).append(layer);
      if (!owner.matches(".case-img-btn") && !(rect.width===34 && rect.height===34 && body===owner)) body.setAttribute("data-cm-body","");
    }
    active={owner,body,rect,layer,focus,isRoute,isPlate};
    update(x,y,mouse);
  }
  function update(x,y,mouse) {
    const s=active;if(!s)return;
    pull(s,x,y,mouse);
    if(s.isPlate){
      const point=platePoint(s.owner,s.body,x,y);
      s.layer.style.setProperty("--cm-x",point.left);s.layer.style.setProperty("--cm-y",point.top);
      return;
    }
    if(s.isRoute){
      const r=s.owner.getBoundingClientRect();
      s.layer.style.setProperty("--cm-x",clamp((x-r.left)/r.width,0,1)*100+"%");
      s.layer.style.setProperty("--cm-y",clamp((y-r.top)/r.height,0,1)*100+"%");
      return;
    }
    const nx=clamp((x-s.rect.x)/s.rect.width,0,1),ny=clamp((y-s.rect.y)/s.rect.height,0,1);
    s.layer.style.setProperty("--cm-x",nx*100+"%");s.layer.style.setProperty("--cm-y",ny*100+"%");
  }
  function paintPointer() {
    queued=0;
    if(!lastPointer || reduce.matches) return;
    const {x,y,target}=lastPointer;const el=nearest(x,y,target);
    if(el)activate(el,x,y,false,true);
    else if(!active?.focus || active.owner!==document.activeElement)release();
  }
  document.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse" || reduce.matches || e.buttons)return;
    lastPointer={x:e.clientX,y:e.clientY,target:e.target};
    if(!queued)queued=requestAnimationFrame(paintPointer);
  },{passive:true});
  document.addEventListener("pointerout",e=>{if(!e.relatedTarget){lastPointer=null;release();}});
  document.addEventListener("focusin",e=>{
    const owner=pick(e.target);
    if(!owner?.matches(":focus-visible") || reduce.matches)return;
    const rect=owner.matches(".social-plate")?owner.getBoundingClientRect():placement(surface(owner),owner);
    activate(owner,rect.x+rect.width/2,rect.y+rect.height/2,true);
  });
  document.addEventListener("focusout",e=>{if(active?.owner===e.target && active.focus)release();});

  function burst(el,x,y) {
    if(reduce.matches||!el)return;
    const body=surface(el),rect=placement(body,el);
    if(!rect.width||!rect.height)return;
    const px=clamp(x,rect.x,rect.x+rect.width),py=clamp(y,rect.y,rect.y+rect.height);
    // Re-create every hover track on press, even after a long hover. Centered
    // keyboard/touch activations use a small off-axis impulse for the same 3D cue.
    lastActivation={owner:el,time:performance.now()};
    const isRoute=el.matches(".arch-route");
    const fullRoute=isRoute && body===el;
    const isPlate=el.matches(".social-plate");
    release(true,isRoute,active?.owner===el);
    const mx=Math.abs(px-rect.x-rect.width/2)<3?rect.x+rect.width*.64:px;
    const my=Math.abs(py-rect.y-rect.height/2)<3?rect.y+rect.height*.37:py;
    activate(el,isRoute||isPlate?x:mx,isRoute||isPlate?y:my);
    if(isRoute)routeState(el,"press",x,y);
    if(active){active.holdUntil=performance.now()+410;active.layer.classList.add("cm-pressed");}
    const zone=make("span","cm-strike cm-effect");
    zone.setAttribute("aria-hidden","true");
    Object.assign(zone.style,{left:rect.x+"px",top:rect.y+"px",width:rect.width+"px",height:rect.height+"px"});
    const pulse=make("i","cm-ripple");pulse.style.left=(px-rect.x)+"px";pulse.style.top=(py-rect.y)+"px";zone.append(pulse);
    const splinters=make("span","cm-sparks cm-effect");
    splinters.setAttribute("aria-hidden","true");splinters.style.left=px+"px";splinters.style.top=py+"px";
    for(let i=0;i<8;i++){
      const dot=make("i","");const angle=(i+.12)*Math.PI/4;const len=17+(i%3)*7;
      dot.style.setProperty("--sx",Math.cos(angle)*len+"px");dot.style.setProperty("--sy",Math.sin(angle)*len+"px");splinters.append(dot);
    }
    const carrier=isRoute||isPlate?body:host(el);
    if(isRoute){
      zone.classList.add("cm-route-local");splinters.classList.add("cm-route-local");
      Object.assign(zone.style,{inset:"0",width:"100%",height:"100%"});
      const hitX=fullRoute?clamp((px-rect.x)/rect.width,0,1):.5;
      const hitY=fullRoute?clamp((py-rect.y)/rect.height,0,1):.5;
      const origin={left:hitX*100+"%",top:hitY*100+"%"};
      Object.assign(pulse.style,origin);Object.assign(splinters.style,origin);
      if(fullRoute){
        zone.classList.add("cm-route-surface");splinters.classList.add("cm-route-surface");
        const reach=Math.hypot(rect.width*Math.max(hitX,1-hitX),rect.height*Math.max(hitY,1-hitY));
        pulse.style.setProperty("--route-wave-size",Math.ceil(2*reach)+"px");
      }
    }else if(isPlate){
      const origin=platePoint(el,body,x,y);
      zone.classList.add("cm-plate-local");splinters.classList.add("cm-plate-local");
      Object.assign(zone.style,{inset:"0",width:"100%",height:"100%"});
      Object.assign(pulse.style,origin);Object.assign(splinters.style,origin);
    }
    carrier.append(zone,splinters);
    const stop=()=>{zone.remove();splinters.remove();sparks.delete(stop);};
    if(sparks.size>=4)sparks.values().next().value();
    sparks.add(stop);setTimeout(stop,455);
    // The independent composite doesn't replace transforms from magnetic, hover or Three.js.
    if(fullRoute){
      // Independent transform properties preserve the layout entrance and magnetic spring.
      el.animate([{scale:"1",translate:"0px 0px"},{scale:"1.014 .967",translate:"-2px 1px",offset:.19},
        {scale:".994 1.012",translate:"1.4px -.6px",offset:.55},{scale:"1",translate:"0px 0px"}],
        {duration:350,easing:"cubic-bezier(.18,.72,.27,1)",composite:"add"});
    }else if(body.animate && !el.matches(".case-img-btn") && !(rect.width===34&&body===el)){
      (isRoute?zone:body).animate([{scale:"1 1"},{scale:"1.095 .88",offset:.22},{scale:".96 1.045",offset:.65},{scale:"1 1"}],
        {duration:320,easing:"cubic-bezier(.19,.7,.24,1)",composite:"add"});
    } else zone.animate?.([{scale:"1.09 .9"},{scale:".97 1.04"},{scale:"1"}],{duration:280});
  }
  document.addEventListener("pointerdown",e=>{
    const el=pick(e.target);
    if(!el||e.button!==0||reduce.matches)return;
    const rect=el.matches(".arch-route,.social-plate")?el.getBoundingClientRect():placement(surface(el),el);
    const px=clamp(e.clientX,rect.x,rect.x+rect.width),py=clamp(e.clientY,rect.y,rect.y+rect.height);
    burst(el,px,py);
    pressed={el,time:performance.now()};
  },{capture:true,passive:true});
  document.addEventListener("pointerup",e=>{
    if(!pressed)return;
    routeState(pressed.el,"release",e.clientX,e.clientY);
    if(e.pointerType!=="mouse")release();
    pressed=null;
  },{capture:true,passive:true});
  document.addEventListener("pointercancel",()=>{pressed=null;release();});
  document.addEventListener("keydown",e=>{
    if(e.repeat||reduce.matches||!["Enter"," "].includes(e.key))return;
    const owner=pick(e.target);if(!owner)return;
    const r=owner.matches(".arch-route,.social-plate")?owner.getBoundingClientRect():placement(surface(owner),owner),x=r.x+r.width/2,y=r.y+r.height/2;
    burst(owner,x,y);
    pressed={el:owner,time:performance.now()};
  },true);
  document.addEventListener("keyup",e=>{
    if(pressed&&["Enter"," "].includes(e.key)){routeState(pressed.el,"release");pressed=null;}
  },true);
  document.addEventListener("click",e=>{
    if(e.detail!==0 || reduce.matches)return;
    const owner=pick(e.target);
    if(!owner || lastActivation?.owner===owner && performance.now()-lastActivation.time<1000)return;
    const r=owner.matches(".social-plate")?owner.getBoundingClientRect():placement(surface(owner),owner);
    burst(owner,r.x+r.width/2,r.y+r.height/2);
  },true);
  function clear() {
    lastPointer=pressed=lastActivation=null;
    if(queued)cancelAnimationFrame(queued);queued=0;
    release(true);for(const stop of [...sparks])stop();
    if(magneticFrame)cancelAnimationFrame(magneticFrame);magneticFrame=0;
    for(const m of magnets.values())eraseMagnet(m);
  }
  document.addEventListener("scroll",()=>release(true),{capture:true,passive:true});
  document.addEventListener("close",e=>{
    if(e.target.matches?.("dialog") && !e.target.open){
      e.target.querySelectorAll(".cm-effect").forEach(el=>document.body.append(el));
      release();
    }
  },true);
  window.addEventListener("resize",clear);window.addEventListener("blur",clear);window.addEventListener("pagehide",clear);
  reduce.addEventListener("change",clear);
})();
