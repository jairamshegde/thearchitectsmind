/** The phone menu: the Menu button opens the page links; Escape, a click elsewhere or a link closes it. */
export function initMenu(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-menu-btn]');
  const links = document.getElementById('site-menu');
  if (!button || !links) return;
  const set = (open: boolean) => button.setAttribute('aria-expanded', String(open));
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  button.addEventListener('click', () => set(!isOpen()));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    set(false);
    button.focus();
  });
  document.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (isOpen() && !button.contains(target) && (!links.contains(target) || target.closest('a'))) set(false);
  });
}
