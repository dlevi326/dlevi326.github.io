const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Resolves when the current glide ends. Chrome drops frames if clips start or stop mid-glide.
let settled = Promise.resolve();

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
    settled.then(sync);
  }, { threshold: 0.35 }).observe(video);
}

// Glide between sections. Native snapping has a fixed, abrupt speed, so on devices with a mouse or
// trackpad we drive the scroll ourselves. Touch keeps native scrolling, and CSS snapping is the fallback.
const canGlide = matchMedia('(hover: hover) and (pointer: fine) and (min-height: 521px)');

if (!reducedMotion) {
  const root = document.documentElement;
  const sections = [...document.querySelectorAll('.hero, .app')];
  let gliding = false;
  let lastWheelAt = 0;
  let lastSize = 0;

  const stops = () => {
    const end = root.scrollHeight - innerHeight;
    return [...sections.map((s) => Math.min(s.offsetTop, end)), end];
  };

  // Picks up quickly, then settles with a long, soft tail.
  const ease = (t) => {
    const p = 1 - (1 - t) ** 2;
    return p * p * (3 - 2 * p);
  };

  const glideTo = (target) => {
    const from = scrollY;
    const distance = target - from;
    if (Math.abs(distance) < 2) return;
    // Short hops, like the footer, take less time so they don't feel sluggish.
    const duration = 650 + 600 * Math.min(1, Math.abs(distance) / innerHeight);
    gliding = true;
    root.style.scrollSnapType = 'none';
    root.style.scrollBehavior = 'auto';
    let done;
    settled = new Promise((resolve) => { done = resolve; });
    let start;
    const step = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      scrollTo(0, from + distance * ease(t));
      if (t < 1) return requestAnimationFrame(step);
      gliding = false;
      root.style.scrollSnapType = '';
      root.style.scrollBehavior = '';
      done();
    };
    requestAnimationFrame(step);
  };

  const glideBy = (direction) => {
    const all = stops();
    const next = direction > 0 ? all.find((y) => y > scrollY + 2) : all.findLast((y) => y < scrollY - 2);
    if (next !== undefined) glideTo(next);
  };

  addEventListener('wheel', (event) => {
    if (!canGlide.matches || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    // A trackpad keeps sending shrinking deltas after the fingers lift. Only a pause or a clear
    // speed-up means a new swipe; otherwise one flick would skip several sections.
    const size = Math.abs(event.deltaY);
    const isNewSwipe = event.timeStamp - lastWheelAt > 120 || size > lastSize * 1.4 + 6;
    lastWheelAt = event.timeStamp;
    lastSize = size;
    if (!gliding && isNewSwipe && size > 0) glideBy(Math.sign(event.deltaY));
  }, { passive: false });

  addEventListener('keydown', (event) => {
    if (!canGlide.matches || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest('a, button') && event.key === ' ') return;
    const down = event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey);
    const up = event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey);
    if (!down && !up) return;
    event.preventDefault();
    if (!gliding) glideBy(down ? 1 : -1);
  });

  for (const link of document.querySelectorAll('.jump a')) {
    link.addEventListener('click', (event) => {
      if (!canGlide.matches || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      if (gliding) return;
      history.pushState(null, '', link.hash);
      glideTo(document.querySelector(link.hash).offsetTop);
    });
  }

  // Load and decode everything up front, so nothing stutters the first time a section glides in.
  addEventListener('load', () => {
    if (!canGlide.matches) return;
    for (const img of document.images) {
      img.loading = 'eager';
      img.decode().catch(() => {});
    }
    for (const video of document.querySelectorAll('.app video')) {
      video.preload = 'auto';
      video.src ||= video.dataset.src;
    }
  });
}
