(() => {
  'use strict';
  const cards = [...document.querySelectorAll('.arch-route-list > .arch-route')];
  if (!cards.length || !window.ResizeObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const profiles = [
    {spring:260,damping:13,dent:17,spread:.17,echo:.15},
    {spring:350,damping:12,dent:14,spread:.13,echo:.40},
    {spring:290,damping:15,dent:15,spread:.21,echo:.20},
    {spring:230,damping:11,dent:21,spread:.14,echo:.30},
    {spring:320,damping:10,dent:18,spread:.17,echo:.48},
    {spring:205,damping:15,dent:18,spread:.23,echo:.17}
  ];
  function node(tag,attrs,parent) {
    const el=document.createElementNS(NS,tag);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
    parent.append(el);return el;
  }
  function gradient(defs,id,x2,y2,stops) {
    const g=node('linearGradient',{id,x1:'0%',y1:'0%',x2,y2},defs);
    for(const [offset,color,alpha] of stops)node('stop',{offset,'stop-color':color,'stop-opacity':alpha},g);
  }
  // Sample a rounded rectangle by distance. Its outward normals carry the waves.
  function perimeter(w,h) {
    const m=5,r=Math.min(24,h*.13,w*.10),l=m,t=m,R=w-m,b=h-m;
    const line=(x,y,ex,ey,nx,ny)=>({len:Math.hypot(ex-x,ey-y),point:s=>[x+(ex-x)*s,y+(ey-y)*s,nx,ny]});
    const arc=(x,y,angle)=>({len:r*Math.PI/2,point:s=>{
      const a=angle+s*Math.PI/2,c=Math.cos(a),n=Math.sin(a);return [x+r*c,y+r*n,c,n];
    }});
    const segments=[
      line(l+r,t,R-r,t,0,-1),arc(R-r,t+r,-Math.PI/2),
      line(R,t+r,R,b-r,1,0),arc(R-r,b-r,0),
      line(R-r,b,l+r,b,0,1),arc(l+r,b-r,Math.PI/2),
      line(l,b-r,l,t+r,-1,0),arc(l+r,t+r,Math.PI)
    ];
    const nodes=[];
    for(const seg of segments){
      const count=Math.max(3,Math.ceil(seg.len/19));
      for(let i=0;i<count;i++){
        const [x,y,nx,ny]=seg.point(i/count);nodes.push({x,y,nx,ny,offset:0,speed:0,goal:0});
      }
    }
    return nodes;
  }
  const round=n=>Math.round(n*10)/10;
  function outline(nodes) {
    const pos=nodes.map(n=>[n.x+n.nx*n.offset,n.y+n.ny*n.offset]);
    const last=pos[pos.length-1],first=pos[0];
    let d='M'+round((first[0]+last[0])/2)+','+round((first[1]+last[1])/2);
    for(let i=0;i<pos.length;i++){
      const a=pos[i],b=pos[(i+1)%pos.length];
      d+='Q'+round(a[0])+','+round(a[1])+' '+round((a[0]+b[0])/2)+','+round((a[1]+b[1])/2);
    }
    return d+'Z';
  }
  for(const [index,card] of cards.entries()){
    const p=profiles[index%profiles.length],id='gel-'+index;
    const svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','jelly-skin');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    const defs=node('defs',{},svg);
    gradient(defs,id+'-face','32%','100%',[
      ['0%','var(--j-top)',1],['28%','var(--j-main)',1],['77%','var(--j-main)',1],['100%','var(--j-base)',1]
    ]);
    gradient(defs,id+'-edge','21%','100%',[
      ['0%','#fff4ff',.88],['12%','#f2d8ff',.34],['45%','#cd81dd',.07],['75%','#240c2b',.22],['98%','#f6c3fe',.50]
    ]);
    const surface=node('g',{fill:'url(#'+id+'-face)'},svg);
    const body=node('path',{id:id+'-shape',class:'jelly-body'},surface);
    const clip=node('clipPath',{id:id+'-clip'},defs);
    node('use',{href:'#'+id+'-shape'},clip);
    const glass=node('g',{'clip-path':'url(#'+id+'-clip)'},svg);
    node('use',{href:'#'+id+'-shape',fill:'none',stroke:'url(#'+id+'-edge)','stroke-width':12},glass);
    node('use',{href:'#'+id+'-shape',fill:'none',stroke:'var(--j-edge)','stroke-width':1.7},glass);
    card.prepend(svg);
    let nodes=[],rest='',width=0,height=0,active=false,pressed=false,focus=false,raf=0,previous=0;
    function reset(){
      cancelAnimationFrame(raf);raf=previous=0;
      for(const n of nodes)n.offset=n.speed=n.goal=0;
      body.setAttribute('d',rest);
    }
    function tick(now){
      raf=0;const dt=Math.min(.028,previous?(now-previous)/1000:1/60);previous=now;
      let moving=false;
      for(const n of nodes){
        n.speed+=((n.goal-n.offset)*p.spring-n.speed*p.damping)*dt;
        n.offset+=n.speed*dt;
        if(Math.abs(n.goal-n.offset)+Math.abs(n.speed)*.1>.045)moving=true;
      }
      if(!moving){
        for(const n of nodes){n.offset=n.goal;n.speed=0;}
        previous=0;
      }
      body.setAttribute('d',!moving&&!active&&!focus&&!pressed?rest:outline(nodes));
      if(moving)raf=requestAnimationFrame(tick);
    }
    function wake(){if(!raf&&!reduced.matches&&nodes.length)raf=requestAnimationFrame(tick);}
    function pressAt(x,y,impulse=false){
      if(reduced.matches||!nodes.length)return;
      let near=nodes[0],dist=Infinity;
      for(const n of nodes){const dd=(n.x-x)**2+(n.y-y)**2;if(dd<dist){dist=dd;near=n;}}
      const widthOfWave=Math.min(88,Math.max(29,Math.min(width,height)*p.spread));
      const force=p.dent*(pressed?1.43:.87);
      for(const n of nodes){
        const d=Math.hypot(n.x-near.x,n.y-near.y)/widthOfWave;
        const pit=Math.exp(-d*d*.64),shoulders=Math.exp(-((d-1.82)**2)/.55);
        n.goal=force*(-pit+p.echo*shoulders)+(pressed?Math.abs(n.nx)*2.8-Math.abs(n.ny)*2.3:0);
        if(impulse)n.speed+=n.goal*4;
      }
      wake();
    }
    function point(e,impulse){const box=card.getBoundingClientRect();pressAt(e.clientX-box.left,e.clientY-box.top,impulse);}
    function release(){
      for(const n of nodes){n.goal=0;n.speed-=n.offset*2.4;}wake();
    }
    function layout(){
      width=card.clientWidth;height=card.clientHeight;if(width<48||height<48)return;
      svg.setAttribute('viewBox','0 0 '+width+' '+height);
      nodes=perimeter(width,height);rest=outline(nodes);reset();
      card.classList.add('has-jelly');
    }
    new ResizeObserver(layout).observe(card);layout();
    card.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;active=true;point(e,true);});
    card.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||pressed)point(e,false);},{passive:true});
    card.addEventListener('pointerdown',e=>{if(e.button!==0)return;pressed=true;point(e,true);},{passive:true});
    card.addEventListener('pointerup',e=>{pressed=false;if(e.pointerType==='touch'){active=false;release();}else point(e,true);});
    card.addEventListener('pointerleave',()=>{active=pressed=false;if(!focus)release();});
    card.addEventListener('pointercancel',()=>{active=pressed=false;release();});
    card.addEventListener('focus',()=>{focus=card.matches(':focus-visible');if(focus)pressAt(width*.32,0,true);});
    card.addEventListener('blur',()=>{focus=false;if(!active)release();});
    reduced.addEventListener('change',reset);
    window.addEventListener('pagehide',()=>{active=pressed=focus=false;reset();});
  }
})();
