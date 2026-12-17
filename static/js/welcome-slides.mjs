const carousel = document.querySelector('[data-carousel]');
if (carousel) {
  const slides = [...carousel.querySelectorAll('[data-slide]')];
  const indicators = [...carousel.querySelectorAll('[data-slide-index]')];
  const pause = carousel.querySelector('#slides-pause');
  const position = carousel.querySelector('#slides-position');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, timer, userPaused = false, motionOptIn = false, hovered = false, focused = false, stopped = false;
  const isPaused = () => userPaused || (motion.matches && !motionOptIn);
  function schedule() {
    clearTimeout(timer);
    if (!isPaused() && !document.hidden && !hovered && !focused && !stopped) timer = setTimeout(() => show(index + 1), 6000);
  }
  function show(next, manual = false) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, n) => slide.hidden = n !== index);
    indicators.forEach((button, n) => button.setAttribute('aria-pressed', String(n === index)));
    position.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    if (manual) carousel.querySelector('#slides-announcement').textContent = slides[index].getAttribute('aria-label');
    schedule();
  }
  carousel.querySelector('[data-carousel-controls]').hidden = false;
  carousel.querySelector('[data-carousel-indicators]').hidden = false;
  carousel.querySelector('#slides-prev').addEventListener('click', () => show(index - 1, true));
  carousel.querySelector('#slides-next').addEventListener('click', () => show(index + 1, true));
  indicators.forEach((button, n) => button.addEventListener('click', () => show(n, true)));
  function updatePause() { pause.setAttribute('aria-pressed', String(isPaused())); pause.textContent = isPaused() ? 'Resume slides' : 'Pause slides'; schedule(); }
  pause.addEventListener('click', () => { if (isPaused()) { userPaused = false; motionOptIn = true; } else userPaused = true; updatePause(); });
  carousel.addEventListener('mouseenter', () => { hovered = true; schedule(); });
  carousel.addEventListener('mouseleave', () => { hovered = false; schedule(); });
  carousel.addEventListener('focusin', () => { focused = true; schedule(); });
  carousel.addEventListener('focusout', event => { focused = carousel.contains(event.relatedTarget); schedule(); });
  motion.addEventListener('change', updatePause);
  document.addEventListener('visibilitychange', schedule);
  addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); });
  addEventListener('pageshow', event => { if (event.persisted) { stopped = false; schedule(); } });
  slides.forEach(slide => {
    const image = slide.querySelector('img');
    const fail = () => { image.hidden = true; slide.querySelector('.image-fallback').hidden = false; };
    image.addEventListener('error', fail);
    if (image.complete && !image.naturalWidth) fail();
  });
  updatePause();
}
