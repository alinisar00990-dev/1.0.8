/* All tools orbit the hero globe on 3 separate rings (different size, tilt, speed and direction).
   Tools pass behind the Earth, then in front of it. */
(() => {
  const stage = document.querySelector('.hero .stage'), box = stage && stage.querySelector('.orbit');
  if (!box) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const all = [...box.querySelectorAll('.otool')];
  // ring settings: size factor, flatness, tilt (radians), speed (negative = other direction), starting angle
  const RINGS = [
    { k: .74, flat: .30, tilt: -.22, speed: .20, phase: 0, line: .30 },
    { k: .88, flat: .34, tilt: .30, speed: -.14, phase: 1.1, line: .22 },
    { k: 1.0, flat: .27, tilt: -.58, speed: .10, phase: 2.2, line: .16 }
  ];
  RINGS.forEach((r, i) => { r.items = all.filter(el => Number(el.dataset.ring) === i); r.t = r.phase; r.lines = []; });
  const NS = 'http://www.w3.org/2000/svg';
  RINGS.forEach(r => ['back', 'front'].forEach(side => {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'orbit-line ' + side); s.setAttribute('aria-hidden', 'true'); s.style.opacity = r.line * 3.2;
    s.dataset.side = side; stage.insertBefore(s, side === 'back' ? box : null); r.lines.push(s);
  }));
  let W = 0, H = 0, cx = 0, cy = 0, paused = false, visible = true, last = performance.now();

  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight; cx = W / 2; cy = H / 2;
    const globe = .34 * Math.min(W, H), base = Math.min(W * .46, 330);
    RINGS.forEach((r, i) => {
      r.rx = Math.min(Math.max(base * r.k, globe * (1.15 + i * .2)), W * .49); r.ry = r.rx * r.flat;
      r.lines.forEach(s => {
        s.setAttribute('viewBox', `${-W / 2} ${-H / 2} ${W} ${H}`);
        const front = s.dataset.side === 'front';
        s.innerHTML = `<g transform="rotate(${r.tilt * 180 / Math.PI})"><path d="M${-r.rx} 0A${r.rx} ${r.ry} 0 0 ${front ? 0 : 1} ${r.rx} 0"/></g>`;
      });
    });
  };
  const place = () => {
    RINGS.forEach(r => {
      const ct = Math.cos(r.tilt), st = Math.sin(r.tilt), n = r.items.length;
      r.items.forEach((el, i) => {
        const a = r.t + i * 2 * Math.PI / n, x = r.rx * Math.cos(a), y = r.ry * Math.sin(a), z = Math.sin(a), k = (z + 1) / 2;
        el.style.transform = `translate(${(cx + x * ct - y * st).toFixed(1)}px,${(cy + x * st + y * ct).toFixed(1)}px) scale(${(.72 + .4 * k).toFixed(3)})`;
        el.style.opacity = (.55 + .45 * k).toFixed(2);
        el.style.zIndex = z > 0 ? 10 : 1;
        el.style.setProperty('--l', z > .95 ? 1 : 0);
      });
    });
  };
  const loop = now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!paused) RINGS.forEach(r => r.t -= dt * r.speed);
    place();
    if (!calm && visible && !document.hidden) requestAnimationFrame(loop);
  };
  size(); place();
  addEventListener('resize', () => { size(); place(); });
  if (!calm) {
    requestAnimationFrame(loop);
    new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(stage);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(loop); } });
    box.addEventListener('pointerover', e => { if (e.target.closest('.otool')) paused = true; });
    box.addEventListener('pointerout', e => { if (e.target.closest('.otool')) paused = false; });
    box.addEventListener('focusin', () => paused = true); box.addEventListener('focusout', () => paused = false);
  }
})();
