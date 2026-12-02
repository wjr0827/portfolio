(() => {
  'use strict';

  const fine = matchMedia('(any-pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lifetime = 200;
  const canvas = document.createElement('canvas');
  canvas.dataset.cursorTrail = '';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10970;contain:strict;';
  const ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;

  let points = [];
  let frame = 0;
  let dirty = null;
  let width = 0, height = 0, left = 0, top = 0;

  function erase() {
    if (dirty) ctx.clearRect(dirty.x, dirty.y, dirty.w, dirty.h);
    dirty = null;
  }
  function reset() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    points = [];
    erase();
  }
  function mount(host) {
    if (canvas.parentElement === host && width === innerWidth && height === innerHeight) return;
    reset();
    host.append(canvas);
    const box = canvas.getBoundingClientRect();
    left = box.left; top = box.top;
    width = innerWidth; height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(box.width * scale));
    canvas.height = Math.max(1, Math.round(box.height * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }
  function draw(now) {
    frame = 0;
    erase();
    while (points.length && points[0].t <= now - lifetime) points.shift();
    if (points.length < 2) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      minX = Math.min(minX,p.x); minY = Math.min(minY,p.y);
      maxX = Math.max(maxX,p.x); maxY = Math.max(maxY,p.y);
    }
    dirty = {x:Math.floor(minX)-8, y:Math.floor(minY)-8, w:Math.ceil(maxX-minX)+18, h:Math.ceil(maxY-minY)+18};
    const layers = [
      ['#a876ff', 5.4, .15],
      ['#c39bff', 2.8, .39],
      ['#ff9ed4', 1.2, .96]
    ];
    // Midpoint quadratic segments share a tangent at every join.
    for (const [color, stroke, opacity] of layers) {
      ctx.strokeStyle = color;
      let x = points[0].x, y = points[0].y;
      for (let i=1; i<points.length; i++) {
        const a = points[i-1], b = points[i];
        const endX = i===points.length-1 ? b.x : (a.x+b.x)/2;
        const endY = i===points.length-1 ? b.y : (a.y+b.y)/2;
        const fresh = Math.max(0,1-(now-(a.t+b.t)/2)/lifetime);
        const taper = .15 + .85 * i/(points.length-1);
        ctx.lineWidth = Math.max(.24,stroke*taper*(.35+.65*fresh));
        ctx.globalAlpha = opacity*fresh*fresh*taper;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(a.x,a.y,endX,endY);
        ctx.stroke();
        x=endX; y=endY;
      }
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }
  function append(ev, now) {
    const x = ev.clientX-left, y = ev.clientY-top;
    const prev = points[points.length-1];
    if (prev && Math.hypot(x-prev.x,y-prev.y)<.8) return;
    const raw = ev.timeStamp > 1e12 ? ev.timeStamp-performance.timeOrigin : ev.timeStamp;
    const t = Number.isFinite(raw) && Math.abs(now-raw)<1000 ? Math.min(now,raw) : now;
    if (prev && t-prev.t>=lifetime) points = [];
    points.push({x,y,t:Math.max(t,points.at(-1)?.t||0)});
  }
  document.addEventListener('pointermove', ev => {
    const target = ev.target;
    if (ev.pointerType!=='mouse' || ev.buttons || !fine.matches || reduced.matches || document.hidden ||
        target.closest?.('input,textarea,select,[contenteditable="true"],iframe,video,#portfolio-boot')) {
      reset(); return;
    }
    mount(target.closest?.('dialog[open]') || document.body);
    const now = performance.now();
    for (const sample of ev.getCoalescedEvents?.() || []) append(sample,now);
    append(ev,now);
    if (points.length>80) points = points.slice(-80);
    if (!frame && points.length>=2) frame = requestAnimationFrame(draw);
  },{passive:true});
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) reset(); },{passive:true});
  for (const event of ['pointercancel','pointerdown','keydown','visibilitychange','focusin']) document.addEventListener(event,reset,{passive:true});
  document.addEventListener('toggle', e => { if (e.target.matches?.('dialog')) reset(); },true);
  document.addEventListener('scroll',reset,{capture:true,passive:true});
  window.addEventListener('resize',reset,{passive:true});
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  fine.addEventListener('change',reset);
  reduced.addEventListener('change',reset);
})();
