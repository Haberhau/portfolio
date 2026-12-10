// case.js · the case pages: the menu and the reveals (the same as the home page's, without the room)
(() => {
  const root = document.documentElement, btn = document.querySelector('.menu-btn'), behind = [document.querySelector('main'), document.querySelector('footer')];
  const setMenu = open => { root.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', open); btn.textContent = open ? 'Close' : 'Menu'; behind.forEach(el => el.inert = open); };
  btn.onclick = () => setMenu(!root.classList.contains('menu-open'));
  document.querySelectorAll('.panel a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
})();
