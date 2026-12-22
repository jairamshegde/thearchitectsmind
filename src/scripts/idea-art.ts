/**
 * Idea drawings start as noise: those below the first screen are scattered, then settle once when
 * they come into view. Hovering a card plays it again. Nothing moves with reduced motion.
 */
export function initIdeaArt(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const settle = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.remove('mix');
      settle.unobserve(e.target);
    }
  }, { threshold: 0.35 });

  for (const art of document.querySelectorAll<HTMLElement>('[data-idea]')) {
    if (art.getBoundingClientRect().top > window.innerHeight) {
      art.classList.add('mix');
      settle.observe(art);
    }
    art.closest('a')?.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      art.classList.add('mix');
      setTimeout(() => art.classList.remove('mix'), 260);
    });
  }
}
