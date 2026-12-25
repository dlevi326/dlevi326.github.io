const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const syncs = [];

// Chrome drops frames if clips start or stop mid-scroll, so wait for the page to settle.
// Browsers without scrollend just switch clips right away.
let scrolling = false;
if ('onscrollend' in window) {
  addEventListener('scroll', () => { scrolling = true; }, { passive: true });
  addEventListener('scrollend', () => {
    scrolling = false;
    for (const sync of syncs) sync();
  });
}

for (const video of document.querySelectorAll('.app video')) {
  const button = video.closest('.app').querySelector('.toggle');
  let wantsPlay = !reducedMotion;
  let visible = false;

  const sync = async () => {
    if (!visible || !wantsPlay) return video.pause();
    if (!video.src) video.src = video.dataset.src;
    // Browsers can refuse autoplay (e.g. iOS Low Power Mode); the poster and Play button remain.
    await video.play().catch(() => {});
  };
  syncs.push(sync);

  const label = () => { button.textContent = video.paused ? 'Play' : 'Pause'; };
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  button.addEventListener('click', () => {
    wantsPlay = video.paused;
    sync();
  });

  label();
  button.hidden = false;
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    if (!scrolling) sync();
  }, { threshold: 0.35 }).observe(video);
}

// Decode images up front so nothing stutters the first time a section scrolls in.
addEventListener('load', () => {
  for (const img of document.images) {
    img.loading = 'eager';
    img.decode().catch(() => {});
  }
});
