"use strict";
const root = document.documentElement;
const themeButton = document.querySelector(".theme-toggle");
function updateThemeButton() {
  const dark = root.dataset.theme === "dark";
  themeButton.setAttribute(
    "aria-label",
    `Switch to ${dark ? "light" : "dark"} mode`,
  );
  themeButton.querySelector(".theme-label").textContent = dark
    ? "Light"
    : "Dark";
  themeButton.querySelector(".theme-icon").textContent = dark ? "☀" : "☾";
}
if (themeButton) {
  themeButton.hidden = false;
  updateThemeButton();
  themeButton.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("portfolio-theme", root.dataset.theme);
    } catch {}
    updateThemeButton();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener(
    "change",
    (event) => {
      let saved;
      try {
        saved = localStorage.getItem("portfolio-theme");
      } catch {}
      if (saved === "light" || saved === "dark") return;
      root.dataset.theme = event.matches ? "dark" : "light";
      updateThemeButton();
    },
  );
}
const resumeMenu = document.querySelector(".resume-menu");
const mobileMenu = document.querySelector(".mobile-menu");
const sidebar = document.querySelector(".sidebar");
function closeMenu(returnFocus = false) {
  root.classList.remove("menu-open");
  sidebar?.style.removeProperty("top");
  mobileMenu?.setAttribute("aria-expanded", "false");
  if (returnFocus) mobileMenu?.focus();
}
if (mobileMenu) {
  root.classList.add("has-menu");
  mobileMenu.hidden = false;
  mobileMenu.addEventListener("click", () => {
    const open = root.classList.toggle("menu-open");
    mobileMenu.setAttribute("aria-expanded", String(open));
    if (open) {
      resumeMenu.open = false;
      sidebar.style.top = `${document.querySelector(".topbar").getBoundingClientRect().bottom}px`;
    } else sidebar.style.removeProperty("top");
  });
  matchMedia("(max-width: 760px)").addEventListener("change", () =>
    closeMenu(),
  );
}
document.addEventListener("click", (event) => {
  if (resumeMenu && !resumeMenu.contains(event.target)) resumeMenu.open = false;
  if (!sidebar?.contains(event.target) && !mobileMenu?.contains(event.target))
    closeMenu();
});
document.addEventListener("focusin", (event) => {
  if (
    root.classList.contains("menu-open") &&
    !sidebar.contains(event.target) &&
    !mobileMenu.contains(event.target)
  )
    closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (resumeMenu?.open) {
    resumeMenu.open = false;
    resumeMenu.querySelector("summary").focus();
  }
  if (root.classList.contains("menu-open")) closeMenu(true);
});
const filters = document.querySelector(".work-filters");
if (filters) {
  filters.hidden = false;
  const buttons = [...filters.querySelectorAll("button")];
  const cards = [...document.querySelectorAll(".work-card")];
  function filterWork() {
    const requested = new URLSearchParams(location.search).get("category");
    const category = buttons.some(
      (button) => button.dataset.filter === requested,
    )
      ? requested
      : "all";
    buttons.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === category),
      ),
    );
    cards.forEach((card) => {
      card.hidden = category !== "all" && card.dataset.category !== category;
    });
    document.querySelector("#filter-status").textContent =
      `Showing ${cards.filter((card) => !card.hidden).length} items.`;
  }
  buttons.forEach((button) =>
    button.addEventListener("click", () => {
      const url = new URL(location.href);
      if (button.dataset.filter === "all") url.searchParams.delete("category");
      else url.searchParams.set("category", button.dataset.filter);
      history.pushState(null, "", url);
      filterWork();
    }),
  );
  addEventListener("popstate", filterWork);
  filterWork();
}
// Keep pipeline navigation visibly on-page, with a short, fixed-duration scroll.
const pipeline = document.querySelector(".odds-pipeline");
if (pipeline) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let scrollFrame = 0;
  let highlightedSection = null;
  let highlightTimer = 0;
  function clearSectionHighlight() {
    clearTimeout(highlightTimer);
    highlightedSection?.classList.remove("pipeline-arrival");
    highlightedSection = null;
  }
  function highlightSection(target) {
    clearSectionHighlight();
    highlightedSection = target.closest(".odds-stage");
    if (!highlightedSection) return;
    highlightedSection.classList.add("pipeline-arrival");
  }
  function stopPipelineScroll() {
    if (scrollFrame) clearSectionHighlight();
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  pipeline.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    const target = document.querySelector(link.hash);
    if (!target) return;
    stopPipelineScroll();
    clearSectionHighlight();
    event.preventDefault();
    const start = window.scrollY;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const padding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const end = Math.max(0, Math.min(
      start + target.getBoundingClientRect().top - margin - padding,
      root.scrollHeight - window.innerHeight,
    ));
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    target.focus({ preventScroll: true });
    // Show the destination tint immediately; removing it starts the CSS fade.
    highlightSection(target);
    if (reducedMotion.matches) {
      window.scrollTo({ top: end, behavior: "instant" });
      // Keep an observable static cue when scrolling and fading are disabled.
      highlightTimer = setTimeout(clearSectionHighlight, 1000);
      return;
    }
    const started = performance.now();
    function animate(now) {
      const progress = Math.min((now - started) / 350, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo({ top: start + (end - start) * eased, behavior: "instant" });
      scrollFrame = progress < 1 ? requestAnimationFrame(animate) : 0;
      if (progress === 1) clearSectionHighlight();
    }
    scrollFrame = requestAnimationFrame(animate);
  });
  // Let manual scrolling, history navigation, or a new preference take over.
  for (const type of ["wheel", "touchstart", "keydown", "popstate", "hashchange"])
    window.addEventListener(type, stopPipelineScroll, { passive: true });
  reducedMotion.addEventListener("change", stopPipelineScroll);
}
// Preserve old bookmarks from the former one-page portfolio.
if (
  document.body.classList.contains("home-page") &&
  ["#work", "#about", "#quiz"].includes(location.hash)
) {
  location.replace(new URL(`${location.hash.slice(1)}/`, location.href));
}
// The arrows are static. Recalculate their endpoints only when the layout changes.
const stage = document.querySelector(".home-stage");
if (stage) {
  const resumeNote = document.querySelector(".resume-note");
  resumeNote.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    resumeMenu.open = true;
    resumeMenu.querySelector("summary").focus();
  });
  function placeArrows() {
    if (innerWidth <= 1200) return;
    stage.classList.add("arrows-ready");
    const frame = stage.getBoundingClientRect();
    const title = document.querySelector("#home-title").getBoundingClientRect();
    const resume = resumeMenu.getBoundingClientRect();
    const work = document.querySelector("#nav-work").getBoundingClientRect();
    const x = title.right - frame.left - 30;
    const y = title.bottom - frame.top + 18;
    const rx = resume.left - frame.left + resume.width / 2;
    const ry = resume.bottom - frame.top + 12;
    document
      .querySelector("#resume-arrow")
      .setAttribute(
        "d",
        `M ${x} ${y} C ${x + 135} ${y + 25}, ${rx + 10} ${y - 30}, ${rx} ${ry}`,
      );
    const sx = title.left - frame.left + 45;
    const sy =
      document.querySelector(".home-meta").getBoundingClientRect().bottom -
      frame.top +
      65;
    const wx = work.right - frame.left + 10;
    const wy = work.top - frame.top + work.height / 2;
    document
      .querySelector("#work-arrow")
      .setAttribute(
        "d",
        `M ${sx} ${sy} C ${sx - 150} ${sy + 20}, ${wx + 100} ${wy}, ${wx} ${wy}`,
      );
    resumeNote.style.left = `${x + 42}px`;
    resumeNote.style.top = `${Math.max(ry + 50, y - 120)}px`;
    const workNote = document.querySelector(".work-note");
    workNote.style.left = `${sx + 20}px`;
    workNote.style.top = `${sy - 18}px`;
  }
  document.fonts.ready.then(placeArrows);
  new ResizeObserver(placeArrows).observe(stage);
}
