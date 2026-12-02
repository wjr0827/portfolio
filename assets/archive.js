(() => {
  "use strict";

  const formatNumber = (value) => String(value).padStart(2, "0");

  function enhancePictures(group) {
    const originals = Array.from(group.querySelectorAll("[data-image]"));
    if (originals.length < 2) return;

    const controls = document.createElement("div");
    controls.className = "arch-photo-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", group.dataset.group + " · 切换作品画面");

    const counter = document.createElement("span");
    counter.className = "arch-photo-counter";
    counter.setAttribute("aria-hidden", "true");
    const buttons = originals.map((link, index) => {
      const button = document.createElement("button");
      const img = link.querySelector("img");
      const thumb = document.createElement("img");
      thumb.src = img.getAttribute("src");
      thumb.alt = "";
      thumb.loading = "lazy";
      button.type = "button";
      button.title = button.ariaLabel = "显示：" + img.alt;
      button.append(thumb);
      button.addEventListener("click", () => select(index));
      button.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const step = event.key === "ArrowLeft" ? -1 : 1;
        const next = (index + step + originals.length) % originals.length;
        select(next);
        buttons[next].focus();
      });
      return button;
    });
    function select(index) {
      originals.forEach((link, i) => {
        if (i === index) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
        buttons[i].setAttribute("aria-pressed", String(i === index));
      });
      counter.textContent = formatNumber(index + 1) + " / " + formatNumber(originals.length);
    }
    const first = originals[0].querySelector("img");
    group.style.setProperty("--arch-picture-ratio", first.getAttribute("width") + "/" + first.getAttribute("height"));
    controls.append(...buttons, counter);
    group.after(controls);
    select(0);
    group.dataset.enhanced = "";
  }

  function enhanceLightbox(dialog) {
    if (!dialog || typeof dialog.showModal !== "function") return;
    const img = dialog.querySelector("[data-view-img]");
    const title = dialog.querySelector("#arch-lightbox-title");
    const count = dialog.querySelector("[data-view-count]");
    const prev = dialog.querySelector("[data-view-prev]");
    const next = dialog.querySelector("[data-view-next]");
    const close = dialog.querySelector("[data-view-close]");
    let group = [];
    let position = 0;
    let origin;

    function show(index) {
      position = index;
      const current = group[position];
      img.src = current.href;
      img.alt = current.dataset.caption;
      count.textContent = formatNumber(position + 1) + " / " + formatNumber(group.length);
      prev.disabled = position === 0;
      next.disabled = position === group.length - 1;
    }
    function moveBy(step) {
      const index = position + step;
      if (index >= 0 && index < group.length) show(index);
    }
    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-image]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      const parent = link.closest("[data-group]");
      if (!parent) return;
      group = Array.from(parent.querySelectorAll("[data-image]"));
      origin = link;
      title.textContent = parent.dataset.group;
      show(group.indexOf(link));
      event.preventDefault();
      dialog.showModal();
      close.focus({preventScroll:true});
    });
    close.addEventListener("click", () => dialog.close());
    prev.addEventListener("click", () => moveBy(-1));
    next.addEventListener("click", () => moveBy(1));
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        moveBy(event.key === "ArrowRight" ? 1 : -1);
      }
    });
    dialog.addEventListener("close", () => origin?.focus({preventScroll:true}));
    let start;
    img.addEventListener("touchstart", (event) => {
      start = event.touches.length === 1 ? {x:event.touches[0].clientX, y:event.touches[0].clientY} : null;
    }, {passive:true});
    img.addEventListener("touchend", (event) => {
      if (!start) return;
      const x = event.changedTouches[0].clientX - start.x;
      const y = event.changedTouches[0].clientY - start.y;
      if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.5) moveBy(x < 0 ? 1 : -1);
      start = null;
    }, {passive:true});
  }

  function enhanceContactSheet(sheet) {
    if (!sheet) return;
    const cards = Array.from(sheet.querySelectorAll("[data-frame]"));
    const filters = Array.from(sheet.querySelectorAll("[data-frame-filter]"));
    const counter = sheet.querySelector("[data-frame-count]");
    const prev = sheet.querySelector("[data-frame-prev]");
    const next = sheet.querySelector("[data-frame-next]");
    const grid = sheet.querySelector(".arch-contact-grid");
    const desktop = window.matchMedia("(min-width:981px) and (min-height:620px) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
    let matched = cards;
    let trigger;
    let lastCount;
    let settle;
    const travel = () => Math.max(0, grid.scrollWidth - grid.clientWidth);
    const step = () => matched.length > 1 ? matched[1].offsetLeft - matched[0].offsetLeft : grid.clientWidth;

    function renderCounter() {
      const first = Math.min(matched.length, Math.round(grid.scrollLeft / step()) + 1);
      if (first !== lastCount || !counter.textContent) {
        lastCount = first;
        const shown = Math.min(matched.length, first + Math.max(0, Math.floor((grid.clientWidth - 1) / step())));
        counter.textContent = formatNumber(first) + (shown > first ? "–" + formatNumber(shown) : "") + " / " + formatNumber(matched.length);
      }
      prev.disabled = grid.scrollLeft < 2;
      next.disabled = grid.scrollLeft >= travel() - 2;
    }
    function scrollYTo(y, immediate) {
      if (window.portfolioLenis) window.portfolioLenis.scrollTo(y, {immediate,force:true,duration:0.55});
      else window.scrollTo({top:y,behavior:immediate ? "instant" : "smooth"});
    }
    function pin() {
      trigger?.kill();
      trigger = null;
      const range = travel();
      if (range < 4 || !desktop.matches || !window.ScrollTrigger) return;
      trigger = window.ScrollTrigger.create({
        id:"archive-gallery", trigger:sheet, pin:true, start:"top 64px",
        end:() => "+=" + Math.min(window.innerHeight * 3.8, travel()),
        invalidateOnRefresh:true, anticipatePin:1,
        onUpdate(self) {
          grid.scrollLeft = self.progress * travel();
          const skew = self.isActive ? Math.max(-3.5, Math.min(3.5, self.getVelocity() / -620)) : 0;
          grid.style.setProperty("--arch-skew", skew + "deg");
          clearTimeout(settle);
          settle = setTimeout(() => grid.style.setProperty("--arch-skew", "0deg"), 70);
          renderCounter();
        }
      });
    }
    function moveTo(x) {
      const end = Math.max(0, Math.min(x, travel()));
      if (trigger && travel() && trigger.isActive) scrollYTo(trigger.start + end/travel() * (trigger.end-trigger.start), false);
      else grid.scrollTo({left:end,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    }
    filters.forEach(button => button.addEventListener("click", () => {
      const category = button.dataset.frameFilter;
      matched = category === "all" ? cards : cards.filter(card => card.dataset.frame === category);
      filters.forEach(filter => filter.setAttribute("aria-pressed", String(filter === button)));
      const originalStart = trigger?.isActive ? trigger.start : null;
      if (originalStart != null) scrollYTo(originalStart, true);
      cards.forEach(card => { card.hidden = !matched.includes(card); });
      grid.scrollLeft = 0;
      lastCount = null;
      pin();
      renderCounter();
      window.ScrollTrigger?.refresh();
    }));
    sheet.querySelector(".arch-sheet-tools").dataset.ready = "";
    prev.addEventListener("click", () => moveTo(grid.scrollLeft - step()));
    next.addEventListener("click", () => moveTo(grid.scrollLeft + step()));
    grid.addEventListener("scroll", renderCounter, {passive:true});
    grid.addEventListener("keydown", event => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      moveTo(grid.scrollLeft + step() * (event.key === "ArrowRight" ? 1 : -1));
    });
    desktop.addEventListener("change", pin);
    let resizeFrame;
    window.addEventListener("resize", () => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        trigger?.refresh();
        lastCount = null;
        renderCounter();
      });
    }, {passive:true});
    pin();
    renderCounter();
  }

  document.querySelectorAll(".arch-pictures").forEach(enhancePictures);
  enhanceLightbox(document.querySelector(".arch-lightbox"));
  enhanceContactSheet(document.querySelector(".arch-frames"));
  const jsBase = document.currentScript?.src;
  const fineMotion = matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)");
  if (fineMotion.matches && jsBase) {
    const fx = document.createElement("script");
    fx.src = new URL("archive-effects.js", jsBase).href;
    document.head.append(fx);
  }
  document.querySelectorAll(".arch-jumps").forEach(menu => {
    document.addEventListener("click", event => {
      if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
    });
    menu.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        menu.open = false;
        menu.querySelector("summary").focus();
      }
    });
  });
})();
