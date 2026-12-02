(() => {
  "use strict";
  const main = document.querySelector(".case-main");
  if (!main) return;

  const dialog = document.querySelector(".case-viewer");
  const fullImage = dialog.querySelector("img");
  const label = dialog.querySelector("[data-view-label]");
  const position = dialog.querySelector("[data-view-index]");
  const stepButtons = [...dialog.querySelectorAll("[data-view-step]")];
  let images = [];
  let current = 0;

  function displayImage(index) {
    current = (index + images.length) % images.length;
    const thumbnail = images[current];
    const container = thumbnail.closest("[data-full]");
    const caption = thumbnail.closest("figure")?.querySelector("figcaption")?.textContent;
    fullImage.src = container?.dataset.full || thumbnail.currentSrc || thumbnail.src;
    fullImage.alt = thumbnail.alt || caption || "作品图像";
    label.textContent = caption || fullImage.alt;
    position.textContent = (current + 1) + " / " + images.length;
    stepButtons.forEach(button => { button.hidden = images.length < 2; });
  }

  if (typeof dialog.showModal === "function") {
    main.querySelectorAll("img").forEach((image, index) => {
      if (image.closest("a, button")) return;
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "case-img-btn";
      const description = image.alt || image.closest("figure")?.querySelector("figcaption")?.textContent || "作品图像 " + (index + 1);
      trigger.setAttribute("aria-label", "放大查看：" + description);
      image.before(trigger);
      trigger.append(image);
      trigger.addEventListener("click", () => {
        const group = trigger.closest(".case-chapter, .case-cover") || main;
        images = [...group.querySelectorAll(".case-img-btn img")];
        displayImage(images.indexOf(image));
        dialog.showModal();
        document.documentElement.classList.add("case-viewing");
      });
    });
    dialog.querySelector(".case-view-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      document.documentElement.classList.remove("case-viewing");
      fullImage.removeAttribute("src");
    });
    stepButtons.forEach(button => button.addEventListener("click", () => displayImage(current + Number(button.dataset.viewStep))));
    dialog.addEventListener("keydown", event => {
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (direction) {
        event.preventDefault();
        displayImage(current + direction);
      }
    });
  }

  const player = main.querySelector(".case-video");
  const clips = [...main.querySelectorAll("[data-clip]")];
  clips.forEach(button => button.addEventListener("click", () => {
    clips.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
    player.poster = button.dataset.poster || "";
    player.src = button.dataset.clip;
    player.setAttribute("aria-label", button.textContent.trim());
    player.play().catch(() => {});
  }));
  main.addEventListener("play", event => {
    if (event.target instanceof HTMLVideoElement) {
      main.querySelectorAll("video").forEach(video => { if (video !== event.target) video.pause(); });
    }
  }, true);

  const chapters = [...main.querySelectorAll("details")];
  let previousOpen = [];
  main.querySelector(".case-print")?.addEventListener("click", () => window.print());
  window.addEventListener("beforeprint", () => {
    previousOpen = chapters.map(chapter => chapter.open);
    chapters.forEach(chapter => { chapter.open = true; });
  });
  window.addEventListener("afterprint", () => {
    chapters.forEach((chapter, index) => { chapter.open = previousOpen[index]; });
  });
})();
