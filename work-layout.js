'use strict';

// Reorder actual nodes so keyboard and screen-reader order matches the layout.
// The source order is also the resting order for cards outside the selected group.
const workSection = document.querySelector('#work');
const workGrid = workSection.querySelector('.project-grid');
const workFrame = workSection.querySelector('.work-grid-frame');
const restingCards = [...workGrid.querySelectorAll('.project-card')];
const categoryButtons = [...workSection.querySelectorAll('.work-filters button')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let runningAnimations = [];
let transitionVersion = 0;

function clearCardAnimations() {
  runningAnimations.forEach((animation) => animation.cancel());
  runningAnimations = [];
  restingCards.forEach((card) => card.classList.remove('is-moving'));
  workFrame.style.height = '';
}

function selectCategory(category) {
  if (workGrid.dataset.activeCategory === category) return;
  const version = ++transitionVersion;

  // Capture the currently painted position, even if a previous move is mid-flight.
  const previousRects = new Map(restingCards.map((card) => [card, card.getBoundingClientRect()]));
  const previousHeight = workFrame.getBoundingClientRect().height;
  clearCardAnimations();

  const promoted = restingCards.filter((card) => card.dataset.category === category);
  const remaining = restingCards.filter((card) => card.dataset.category !== category);
  workGrid.dataset.activeCategory = category;
  for (const card of [...promoted, ...remaining]) {
    card.classList.toggle('featured', card.dataset.category === category);
    card.classList.toggle('compact', card.dataset.category !== category);
    workGrid.append(card);
  }
  categoryButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  });
  const label = categoryButtons.find((button) => button.dataset.category === category).textContent;
  workSection.querySelector('#work-status').textContent =
    `${label} first: ${promoted.length} featured ${promoted.length === 1 ? 'card' : 'cards'}. All five works remain available.`;

  if (reducedMotion.matches || typeof workGrid.animate !== 'function') return;

  // FLIP: lay out the new grid, then animate from each card's previous rectangle.
  // The frame height moves too, so About does not jump while the rows resize.
  const timing = { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
  const nextRects = new Map(restingCards.map((card) => [card, card.getBoundingClientRect()]));
  const nextHeight = workGrid.getBoundingClientRect().height;
  workFrame.style.height = `${nextHeight}px`;
  runningAnimations.push(
    workFrame.animate([{ height: `${previousHeight}px` }, { height: `${nextHeight}px` }], timing),
  );

  for (const card of restingCards) {
    const before = previousRects.get(card);
    const after = nextRects.get(card);
    card.classList.add('is-moving');
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    const sx = before.width / after.width;
    const sy = before.height / after.height;
    runningAnimations.push(
      card.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ],
        timing,
      ),
    );
  }

  Promise.allSettled(runningAnimations.map((animation) => animation.finished)).then(() => {
    // A newer click owns the layout; don't clear its animations when ours end.
    if (version === transitionVersion) clearCardAnimations();
  });
}

categoryButtons.forEach((button) => {
  button.addEventListener('click', () => selectCategory(button.dataset.category));
});

// A resized viewport invalidates old pixel rectangles; settle into the CSS layout.
function settleLayout() {
  transitionVersion++;
  clearCardAnimations();
}
window.addEventListener('resize', settleLayout);
reducedMotion.addEventListener('change', settleLayout);
workSection.querySelector('.work-filters').hidden = false;
workSection.classList.add('work-ready');
