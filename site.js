const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const video of document.querySelectorAll('.phone video')) {
  const button = video.parentElement.querySelector('.toggle');
  let wantsPlay = !reducedMotion;

  const sync = async (visible) => {
    if (!visible || !wantsPlay) return video.pause();
    if (!video.src) video.src = video.dataset.src;
    // Browsers can refuse autoplay (e.g. iOS Low Power Mode); the poster and Play button remain.
    await video.play().catch(() => {});
  };

  const label = () => { button.textContent = video.paused ? 'Play' : 'Pause'; };
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  button.addEventListener('click', () => {
    wantsPlay = video.paused;
    sync(true);
  });

  label();
  button.hidden = false;
  new IntersectionObserver(([entry]) => sync(entry.isIntersecting), { threshold: 0.35 }).observe(video);
}
