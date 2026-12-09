/* The six tools. Files are processed in the browser and are not uploaded. */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const tool = document.body.dataset.tool;
  const kb = n => n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const base = name => name.replace(/\.[^.]+$/, '') || 'file';
  const say = (text, kind = '') => { const s = $('#status'); s.className = 'status ' + kind; s.textContent = text; };
  const progress = v => { const b = $('#bar'); if (!b) return; b.hidden = v === null; b.classList.toggle('indef', v === -1); b.firstElementChild.style.width = v >= 0 ? v + '%' : ''; };
  const urls = {};
  const objectUrl = (key, blob) => { if (urls[key]) URL.revokeObjectURL(urls[key]); return urls[key] = URL.createObjectURL(blob); };
  function offer(blob, name) {
    const a = $('#save'); a.href = objectUrl('save', blob); a.download = name; a.hidden = false;
    a.querySelector('span').textContent = `Download ${name} (${kb(blob.size)})`;
    a.classList.add('btn-primary'); a.classList.remove('btn-ghost');
    try { a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browser */ }
  }
  const reset = () => { const a = $('#save'); if (a) a.hidden = true; say(''); progress(null); };
  function dropzone(onFiles) {
    const zone = $('.drop'), input = $('#file');
    input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
    ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); });
    // a file dropped beside the zone should not navigate away
    ['dragover', 'drop'].forEach(t => addEventListener(t, e => e.preventDefault()));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.click(); });
  }
  const loadScript = src => new Promise((ok, no) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.append(s);
  });
  const loadImage = file => new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => { URL.revokeObjectURL(u); ok(im); };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('decode')); };
    im.src = u;
  });
  const toBlob = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('encode')), type, q));
  const show = (id, blob, label) => { const f = $('#' + id); f.hidden = false; f.querySelector('img').src = objectUrl(id, blob); f.querySelector('figcaption').textContent = label; };

  /* ---------- shared image helpers ---------- */
  const MAXPX = 16e6; // phones cannot make canvases much larger than ~16 megapixels
  async function decode(file) {
    let src = null, w = 0, h = 0, url = null;
    if (window.createImageBitmap) {
      try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; } catch { src = null; }
    }
    if (!src) {
      url = URL.createObjectURL(file);
      src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('decode')); im.src = url; });
      w = src.naturalWidth; h = src.naturalHeight;
    }
    if (!w || !h) throw new Error('decode');
    return { src, w, h, close() { if (src.close) src.close(); if (url) URL.revokeObjectURL(url); } };
  }
  const fit = (im, maxW, cap = MAXPX) => {
    let s = maxW && maxW < im.w ? maxW / im.w : 1;
    if (im.w * im.h * s * s > cap) s = Math.sqrt(cap / (im.w * im.h));
    return { w: Math.max(1, Math.round(im.w * s)), h: Math.max(1, Math.round(im.h * s)), shrunk: s < 1 };
  };
  const paintCanvas = (im, w, h, fill) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (fill) { x.fillStyle = fill; x.fillRect(0, 0, w, h); }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im.src, 0, 0, w, h);
    return c;
  };
  function hasAlpha(im) {
    const w = Math.min(im.w, 200), h = Math.min(im.h, 200), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im.src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
    return false;
  }
  const encodeAs = async (canvas, type, q) => { try { const b = await toBlob(canvas, type, q); return b.type === type ? b : null; } catch { return null; } };
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  /* ---------- image compressor + converter ---------- */
  if (tool === 'compress' || tool === 'convert') {
    let file = null, info = null;
    const run = $('#run'), q = $('#quality'), isCompress = tool === 'compress';
    dropzone(async ([f]) => {
      reset(); $('#after').hidden = true;
      try {
        const im = await decode(f); im.close();
        file = f; info = { w: im.w, h: im.h }; run.disabled = false;
        show('before', f, `Original · ${im.w}×${im.h} · ${kb(f.size)}`);
        say('Ready: ' + f.name + (im.w * im.h > MAXPX ? ' (very large photo: it will be scaled down a little so your phone can process it)' : ''));
      } catch { file = null; run.disabled = true; $('#before').hidden = true; say('This file could not be read as an image. Try JPG, PNG or WebP. (HEIC photos from iPhones are not supported by most browsers.)', 'error'); }
    });
    q.addEventListener('input', () => $('#qval').textContent = q.value + '%');
    const target = $('#target');
    if (target) target.addEventListener('input', () => { q.disabled = !!Number(target.value); });

    // encode once at a fixed quality, or search for the best quality that fits a target size
    async function make(im, o) {
      const alpha = hasAlpha(im), d = fit(im, o.maxW);
      const types = o.type === 'auto' ? (alpha ? ['image/webp', 'image/png'] : ['image/jpeg', 'image/webp']) : [o.type];
      const encode = async (w, h, quality) => {
        let best = null;
        for (const t of types) {
          const c = paintCanvas(im, w, h, t === 'image/jpeg' ? o.fill : null);
          const b = await encodeAs(c, t, quality);
          if (b && (!best || b.size < best.size)) best = b;
        }
        return best;
      };
      let w = d.w, h = d.h, quality = o.q, blob = await encode(w, h, quality);
      if (!blob) throw new Error('unsupported');
      if (o.targetBytes && blob.size > o.targetBytes) {
        for (let round = 0; round < 8; round++) {
          let lo = .08, hi = .92, found = null;
          for (let i = 0; i < 7; i++) {
            const mid = (lo + hi) / 2, b = await encode(w, h, mid);
            if (b && b.size <= o.targetBytes) { found = { b, mid }; lo = mid; } else hi = mid;
          }
          if (found) { blob = found.b; quality = found.mid; break; }
          w = Math.max(1, Math.round(w * .85)); h = Math.max(1, Math.round(h * .85));
          blob = await encode(w, h, .6) || blob;
          if (blob.size <= o.targetBytes) break;
        }
      }
      return { blob, w, h, quality, shrunk: d.shrunk || w < im.w };
    }

    run.onclick = async () => {
      if (!file) return say('Choose an image first.', 'error');
      run.disabled = true; $('#save').hidden = true; progress(-1); say(isCompress ? 'Compressing…' : 'Converting…');
      await new Promise(r => setTimeout(r, 30)); // let the status paint first
      let im;
      try {
        im = await decode(file);
        const kbTarget = target ? Number(target.value) : 0;
        const o = { type: $('#format').value, q: Number(q.value) / 100, maxW: Number($('#maxw').value) || 0, fill: $('#fill').value, targetBytes: kbTarget > 0 ? kbTarget * 1024 : 0 };
        const r = await make(im, o);
        const ext = EXT[r.blob.type] || 'img';
        show('after', r.blob, `Result · ${r.w}×${r.h} · ${kb(r.blob.size)}`);
        offer(r.blob, `${base(file.name)}-${isCompress ? 'compressed' : 'converted'}.${ext}`);
        const diff = Math.round((1 - r.blob.size / file.size) * 100);
        if (isCompress) {
          if (o.targetBytes && r.blob.size > o.targetBytes) say(`Closest we could get is ${kb(r.blob.size)}. Try a smaller maximum width or a larger target.`, 'error');
          else if (diff > 0) say(`Done. The new file is ${diff}% smaller (${kb(file.size)} → ${kb(r.blob.size)}).${r.shrunk && !o.maxW ? ' The photo was also scaled down to fit your device.' : ''}`, 'ok');
          else say(`This image is already well compressed: the result is ${-diff}% larger. Lower the quality, set a smaller width, or keep the original.`, 'error');
        } else say(`Done. Saved as ${ext.toUpperCase()} (${kb(r.blob.size)}).`, 'ok');
      } catch (e) {
        console.error(e);
        say(e.message === 'unsupported' ? 'Your browser cannot create this format. Choose JPG or PNG.' : 'Could not process this image. It may be too large for this device. Try setting a smaller maximum width.', 'error');
      } finally { if (im) im.close(); progress(null); run.disabled = false; }
    };
  }

  /* ---------- background remover ---------- */
  if (tool === 'background') {
    let file = null, mode = 'ai', picked = null, pickCanvas = null;
    const run = $('#run');
    const solidBox = $('#solidOptions');
    const setMode = m => {
      mode = m; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === m));
      solidBox.hidden = m !== 'solid'; reset();
    };
    $$('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    const tol = $('#tol'), smooth = $('#smooth');
    tol.oninput = () => $('#tolval').textContent = tol.value;
    smooth.oninput = () => $('#smval').textContent = smooth.value;

    /* tap the original photo to choose the background colour */
    const sw = $('#pickSw'), txt = $('#pickTxt'), resetBtn = $('#pickReset');
    const showPick = () => { sw.style.background = picked ? `rgb(${picked.join(',')})` : ''; txt.textContent = picked ? 'Picked colour: ' + '#' + picked.map(v => v.toString(16).padStart(2, '0')).join('') : 'Auto-detected from the photo edges'; resetBtn.hidden = !picked; };
    resetBtn.onclick = () => { picked = null; showPick(); };
    $('#before').addEventListener('click', e => {
      const img = e.target.closest('img'); if (!img || !pickCanvas || mode !== 'solid') return;
      const r = img.getBoundingClientRect(), nw = pickCanvas.width, nh = pickCanvas.height, sc = Math.min(r.width / nw, r.height / nh);
      const x = Math.floor((e.clientX - r.left - (r.width - nw * sc) / 2) / sc), y = Math.floor((e.clientY - r.top - (r.height - nh * sc) / 2) / sc);
      if (x < 0 || y < 0 || x >= nw || y >= nh) return;
      const d = pickCanvas.getContext('2d').getImageData(x, y, 1, 1).data; picked = [d[0], d[1], d[2]]; showPick();
      say('Background colour picked. Press Remove background to apply it.');
    });

    dropzone(async ([f]) => {
      reset(); $('#after').hidden = true; $('#backdrops').hidden = true; picked = null; showPick();
      try {
        const im = await decode(f);
        const s = Math.min(1, 1200 / Math.max(im.w, im.h)); pickCanvas = paintCanvas(im, Math.round(im.w * s), Math.round(im.h * s)); im.close();
        file = f; run.disabled = false; show('before', f, `Original · ${im.w}×${im.h} · ${kb(f.size)}`);
        $('#before').classList.toggle('pick', true);
        say('Ready: ' + f.name);
      } catch { file = null; run.disabled = true; $('#before').hidden = true; say('This file could not be read as an image. Try JPG, PNG or WebP.', 'error'); }
    });

    /* preview backdrop: see the cut-out on white, black or a colour */
    const fig = $('#after');
    $$('#backdrops [data-bk]').forEach(b => b.onclick = () => {
      $$('#backdrops [data-bk]').forEach(x => x.setAttribute('aria-pressed', x === b));
      const v = b.dataset.bk; fig.classList.toggle('bk', v !== 'check'); fig.style.setProperty('--bkcol', v === 'check' ? '' : v);
    });

    const done = (blob, source, note) => {
      show('after', blob, `Transparent PNG · ${kb(blob.size)}`); $('#backdrops').hidden = false;
      offer(blob, base(source.name) + '-no-bg.png');
      say((note ? note + ' ' : '') + 'Background removed. Check the edges before using it.', note ? '' : 'ok');
    };

    /* ---- built-in remover: works offline, best for plain or studio backgrounds ---- */
    function autoRefs(p, W, H) {
      const bins = new Map(), total = 2 * (W + H);
      const add = (x, y) => {
        const i = (y * W + x) * 4; if (p[i + 3] < 10) return;
        const k = (p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | (p[i + 2] >> 3), e = bins.get(k);
        if (e) { e.n++; e.r += p[i]; e.g += p[i + 1]; e.b += p[i + 2]; } else bins.set(k, { n: 1, r: p[i], g: p[i + 1], b: p[i + 2] });
      };
      for (let x = 0; x < W; x++) { add(x, 0); add(x, H - 1); }
      for (let y = 1; y < H - 1; y++) { add(0, y); add(W - 1, y); }
      const list = [...bins.values()].sort((a, b) => b.n - a.n), avg = e => [e.r / e.n, e.g / e.n, e.b / e.n];
      if (!list.length) return [[255, 255, 255]];
      const first = avg(list[0]), refs = [first];
      for (const e of list.slice(1, 6)) { // extra shades only if they look like the same backdrop
        const c = avg(e); if (e.n / total >= .05 && Math.hypot(c[0] - first[0], c[1] - first[1], c[2] - first[2]) < 110 && refs.length < 3) refs.push(c);
      }
      return refs;
    }
    function boxBlur(a, W, H, r) {
      const t = new Uint8Array(a.length), d = 2 * r + 1, cl = (v, m) => v < 0 ? 0 : v > m ? m : v;
      for (let y = 0; y < H; y++) { const o = y * W; let sum = 0; for (let x = -r; x <= r; x++) sum += a[o + cl(x, W - 1)]; for (let x = 0; x < W; x++) { t[o + x] = sum / d; sum += a[o + cl(x + r + 1, W - 1)] - a[o + cl(x - r, W - 1)]; } }
      for (let x = 0; x < W; x++) { let sum = 0; for (let y = -r; y <= r; y++) sum += t[cl(y, H - 1) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = sum / d; sum += t[cl(y + r + 1, H - 1) * W + x] - t[cl(y - r, H - 1) * W + x]; } }
    }
    async function solid(source) {
      const im = await decode(source), d = fit(im, 0, 12e6), W = d.w, H = d.h, N = W * H;
      const c = paintCanvas(im, W, H); im.close();
      const x = c.getContext('2d', { willReadFrequently: true }), img = x.getImageData(0, 0, W, H), p = img.data;
      const refs = picked ? [picked] : autoRefs(p, W, H), r0 = refs[0];
      const dist = (o, r) => { const dr = p[o] - r[0], dg = p[o + 1] - r[1], db = p[o + 2] - r[2], rm = (p[o] + r[0]) / 2; return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db); };
      const near = o => { let m = 1e9; for (const r of refs) { const v = dist(o, r); if (v < m) m = v; } return m; };
      const limit = Number(tol.value) * 2.4, step = limit * .18;
      const bg = new Uint8Array(N), stack = new Int32Array(N + 8); let sp = 0;
      const push = (j, from) => {
        if (bg[j]) return;
        const o = j * 4; let ok = p[o + 3] < 10 || near(o) <= limit;
        if (!ok && from >= 0) { const f = from * 4; ok = Math.hypot(p[o] - p[f], p[o + 1] - p[f + 1], p[o + 2] - p[f + 2]) <= step && near(o) <= limit * 2.2; } // soft gradients and shadows
        if (ok) { bg[j] = 1; stack[sp++] = j; }
      };
      for (let i = 0; i < W; i++) { push(i, -1); push((H - 1) * W + i, -1); }
      for (let j = 0; j < H; j++) { push(j * W, -1); push(j * W + W - 1, -1); }
      let ticks = 0;
      while (sp) {
        const i = stack[--sp], col = i % W;
        if (col > 0) push(i - 1, i); if (col < W - 1) push(i + 1, i); if (i >= W) push(i - W, i); if (i < N - W) push(i + W, i);
        if (++ticks % 400000 === 0) await new Promise(r => setTimeout(r)); // keep the page responsive
      }
      if ($('#holes').checked) for (let i = 0; i < N; i++) if (!bg[i] && near(i * 4) <= limit * .75) bg[i] = 1;
      // drop tiny leftover specks of the old background
      const minArea = Math.max(40, Math.round(N * .0004)), seen = new Uint8Array(N), q = new Int32Array(N);
      for (let s0 = 0; s0 < N; s0++) {
        if (bg[s0] || seen[s0]) continue;
        let h = 0, t = 0; q[t++] = s0; seen[s0] = 1;
        while (h < t) { const i = q[h++], col = i % W; const nb = [col > 0 ? i - 1 : -1, col < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]; for (const j of nb) if (j >= 0 && !bg[j] && !seen[j]) { seen[j] = 1; q[t++] = j; } }
        if (t < minArea) for (let k = 0; k < t; k++) bg[q[k]] = 1;
      }
      // smooth edges: blur the cut-out mask, then sharpen the ramp so edges are soft but not blurry
      const alpha = new Uint8Array(N); for (let i = 0; i < N; i++) alpha[i] = bg[i] ? 0 : 255;
      const r = Math.round(Number(smooth.value));
      if (r > 0) { boxBlur(alpha, W, H, r); const gain = 2.2; for (let i = 0; i < N; i++) { const v = (alpha[i] - 128) * gain + 128; alpha[i] = v < 0 ? 0 : v > 255 ? 255 : v; } }
      for (let i = 0, o = 3; i < N; i++, o += 4) {
        const a = alpha[i]; p[o] = a;
        if (a > 0 && a < 255) { const k = a / 255; for (let ch = 0; ch < 3; ch++) { const v = (p[o - 3 + ch] - (1 - k) * r0[ch]) / k; p[o - 3 + ch] = v < 0 ? 0 : v > 255 ? 255 : v; } } // remove the coloured fringe
      }
      x.putImageData(img, 0, 0);
      return toBlob(c, 'image/png');
    }

    /* ---- AI remover: tries several sources, one photo at a time ---- */
    const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
    const SOURCES = [
      { v: '1.4.5', model: 'small', url: v => `https://cdn.jsdelivr.net/npm/@imgly/background-removal@${v}/+esm` },
      { v: '1.5.5', model: 'isnet_quint8', url: v => `https://cdn.jsdelivr.net/npm/@imgly/background-removal@${v}/+esm` },
      { v: '1.4.5', model: 'small', url: v => `https://esm.sh/@imgly/background-removal@${v}` }
    ];
    const loaded = {};
    async function ai(source) {
      const im = await decode(source), d = fit(im, 0, 2048 * 2048), c = paintCanvas(im, d.w, d.h); im.close(); // 2K keeps phones from running out of memory
      const input = await toBlob(c, 'image/png');
      let lastError;
      for (const s of SOURCES) {
        const key = s.url(s.v);
        try {
          say('Loading the AI model…'); progress(-1);
          const lib = loaded[key] || (loaded[key] = await withTimeout(import(key), 25000));
          const remove = lib.removeBackground || lib.default;
          if (typeof remove !== 'function') throw new Error('bad library');
          return await remove(input, {
            publicPath: `https://staticimgly.com/@imgly/background-removal-data/${s.v}/dist/`, model: s.model, output: { format: 'image/png' },
            progress: (k, cur, total) => {
              if (/fetch/.test(k) && total) { progress(Math.round(cur / total * 100)); say(`Downloading the AI model… ${Math.round(cur / total * 100)}% (first run only)`); }
              else { progress(-1); say('Removing the background…'); }
            }
          });
        } catch (e) { console.warn('AI source failed', key, e); lastError = e; delete loaded[key]; }
      }
      throw lastError || new Error('AI unavailable');
    }

    run.onclick = async () => {
      if (!file) return say('Choose an image first.', 'error');
      const source = file; run.disabled = true; $('#save').hidden = true; $('#backdrops').hidden = true; progress(-1);
      say(mode === 'ai' ? 'Starting the AI remover. The first run downloads a model (about 40 MB).' : 'Removing the background…');
      await new Promise(r => setTimeout(r, 30));
      try {
        if (mode === 'ai') {
          try { done(await ai(source), source); }
          catch (e) {
            console.error(e); say('The AI model could not load, so the built-in remover is being used instead…'); progress(-1);
            done(await solid(source), source, 'The AI model was unavailable (check your connection), so the built-in remover was used. It works best on plain backgrounds.');
          }
        } else done(await solid(source), source);
      } catch (e) {
        console.error(e);
        say('Could not process this image. It may be too large for this device. Try a smaller photo.', 'error');
      } finally { progress(null); run.disabled = false; }
    };
    setMode('ai'); showPick();
  }

  /* ---------- PDF toolkit ---------- */
  if (tool === 'pdf') {
    let files = [], mode = 'merge';
    const run = $('#run'), input = $('#file');
    const render = () => {
      const ul = $('#files'); ul.textContent = '';
      files.forEach((f, i) => {
        const li = document.createElement('li'), s = document.createElement('span');
        s.textContent = `${i + 1}. ${f.name} · ${kb(f.size)}`; li.append(s);
        [['↑', 'Move up', i === 0, () => files.splice(i - 1, 0, ...files.splice(i, 1))],
         ['↓', 'Move down', i === files.length - 1, () => files.splice(i + 1, 0, ...files.splice(i, 1))],
         ['✕', 'Remove', false, () => files.splice(i, 1)]].forEach(([t, label, off, act]) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.disabled = off; b.setAttribute('aria-label', `${label} ${f.name}`);
          b.onclick = () => { act(); reset(); render(); }; li.append(b);
        });
        ul.append(li);
      });
      run.disabled = !files.length;
    };
    const setMode = m => {
      mode = m;
      $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mode === m));
      $('#rangeField').hidden = !(m === 'extract' || m === 'rotate');
      $('#angleField').hidden = m !== 'rotate';
      input.multiple = m === 'merge';
      if (m !== 'merge') files = files.slice(0, 1);
      reset(); render();
    };
    $$('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    dropzone(list => {
      const pdfs = list.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      reset();
      files = mode === 'merge' ? files.concat(pdfs) : pdfs.slice(0, 1).length ? pdfs.slice(0, 1) : files;
      render();
      if (pdfs.length < list.length) say('Only PDF files can be added.', 'error');
    });
    const pages = (text, count) => {
      if (!text.trim()) return [...Array(count).keys()];
      const out = [];
      for (const part of text.split(',')) {
        const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
        if (!m) throw new Error('range');
        const a = +m[1], b = +(m[2] || m[1]);
        if (a < 1 || b > count || a > b) throw new Error('range');
        for (let i = a; i <= b; i++) out.push(i - 1);
      }
      return out;
    };
    const pdfBlob = async d => new Blob([await d.save()], { type: 'application/pdf' });
    run.onclick = async () => {
      if (mode === 'merge' && files.length < 2) return say('Add at least two PDF files to merge.', 'error');
      if (!files.length) return say('Choose a PDF file first.', 'error');
      run.disabled = true; $('#save').hidden = true; progress(-1); say('Working…');
      try {
        await loadScript('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js');
        const { PDFDocument, degrees } = window.PDFLib;
        const open = async f => PDFDocument.load(await f.arrayBuffer());
        if (mode === 'merge') {
          const out = await PDFDocument.create();
          for (const f of files) { const d = await open(f); (await out.copyPages(d, d.getPageIndices())).forEach(p => out.addPage(p)); }
          offer(await pdfBlob(out), 'merged.pdf'); say(`Merged ${files.length} files into ${out.getPageCount()} pages.`, 'ok');
        } else {
          const d = await open(files[0]), name = base(files[0].name), count = d.getPageCount();
          if (mode === 'rotate') {
            const sel = [...new Set(pages($('#range').value, count))], angle = Number($('#angle').value);
            sel.forEach(i => { const p = d.getPage(i); p.setRotation(degrees((p.getRotation().angle + angle) % 360)); });
            offer(await pdfBlob(d), name + '-rotated.pdf'); say(`Rotated ${sel.length} page(s) by ${angle}°.`, 'ok');
          } else if (mode === 'extract') {
            if (!$('#range').value.trim()) throw new Error('range');
            const sel = pages($('#range').value, count), out = await PDFDocument.create();
            (await out.copyPages(d, sel)).forEach(p => out.addPage(p));
            offer(await pdfBlob(out), name + '-extract.pdf'); say(`Extracted ${sel.length} page(s).`, 'ok');
          } else {
            await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
            const zip = new window.JSZip(), pad = String(count).length;
            for (let i = 0; i < count; i++) {
              const out = await PDFDocument.create(), [p] = await out.copyPages(d, [i]); out.addPage(p);
              zip.file(`${name}-page-${String(i + 1).padStart(pad, '0')}.pdf`, await out.save());
              say(`Splitting page ${i + 1} of ${count}…`);
            }
            offer(await zip.generateAsync({ type: 'blob' }), name + '-pages.zip'); say(`Split into ${count} separate PDF files (inside one ZIP).`, 'ok');
          }
        }
      } catch (e) {
        console.error(e);
        say(e.message === 'offline' ? 'The PDF library could not load. Check your internet connection and try again.'
          : e.message === 'range' ? 'Enter valid page numbers, for example 1-3, 5. They must exist in this PDF.'
          : /encrypted/i.test(e.message) ? 'This PDF is password protected. Remove the password with software you trust, then try again.'
          : 'Could not process this PDF. The file may be damaged.', 'error');
      } finally { progress(null); run.disabled = false; }
    };
    setMode('merge');
  }

  /* ---------- video to audio ---------- */
  if (tool === 'video') {
    let file = null;
    const run = $('#run'), player = $('#player');
    dropzone(([f]) => { reset(); player.hidden = true; file = f; run.disabled = false; say(`Ready: ${f.name} · ${kb(f.size)}` + (f.size > 300 * 1048576 ? ' — large files may run out of memory on phones.' : '')); });
    const pcm = f32 => { const out = new Int16Array(f32.length); for (let i = 0; i < f32.length; i++) { const s = Math.max(-1, Math.min(1, f32[i])); out[i] = s < 0 ? s * 32768 : s * 32767; } return out; };
    function wav(buf) {
      const ch = Math.min(2, buf.numberOfChannels), n = buf.length, rate = buf.sampleRate, view = new DataView(new ArrayBuffer(44 + n * ch * 2));
      const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); view.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, ch, true);
      view.setUint32(24, rate, true); view.setUint32(28, rate * ch * 2, true); view.setUint16(32, ch * 2, true); view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, n * ch * 2, true);
      const data = [...Array(ch).keys()].map(c => pcm(buf.getChannelData(c)));
      let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, o += 2) view.setInt16(o, data[c][i], true);
      return new Blob([view], { type: 'audio/wav' });
    }
    async function mp3(buf) {
      await loadScript('https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js');
      const ch = Math.min(2, buf.numberOfChannels), enc = new window.lamejs.Mp3Encoder(ch, buf.sampleRate, Number($('#bitrate').value));
      const left = pcm(buf.getChannelData(0)), right = ch > 1 ? pcm(buf.getChannelData(1)) : null, parts = [], step = 1152 * 50;
      for (let i = 0; i < left.length; i += step) {
        const out = right ? enc.encodeBuffer(left.subarray(i, i + step), right.subarray(i, i + step)) : enc.encodeBuffer(left.subarray(i, i + step));
        if (out.length) parts.push(new Uint8Array(out));
        progress(Math.round(i / left.length * 100));
        await new Promise(r => setTimeout(r));
      }
      const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
      return new Blob(parts, { type: 'audio/mpeg' });
    }
    const fmt = $('#format'); fmt.onchange = () => $('#bitrateField').hidden = fmt.value !== 'mp3';
    run.onclick = async () => {
      if (!file) return say('Choose a video first.', 'error');
      run.disabled = true; $('#save').hidden = true; player.hidden = true; progress(-1); say('Reading the audio track…');
      let ctx;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        ctx = new Ctx({ sampleRate: 44100 });
        const buf = await ctx.decodeAudioData(await file.arrayBuffer());
        say('Creating the audio file…');
        await new Promise(r => setTimeout(r, 30));
        const type = fmt.value, blob = type === 'mp3' ? await mp3(buf) : wav(buf);
        player.src = objectUrl('player', blob); player.hidden = false;
        offer(blob, `${base(file.name)}.${type}`);
        say(`Done. Extracted ${Math.floor(buf.duration / 60)}:${String(Math.round(buf.duration % 60)).padStart(2, '0')} of audio.`, 'ok');
      } catch (e) {
        console.error(e);
        say(e.message === 'offline' ? 'The MP3 encoder could not load. Check your connection, or choose WAV, which needs no download.' : 'No readable audio was found. The video may be silent, use an unsupported codec, or be too large. Try an MP4 or WebM file.', 'error');
      } finally { if (ctx) ctx.close(); progress(null); run.disabled = false; }
    };
  }

  /* ---------- image resizer ---------- */
  if (tool === 'resize') {
    let file = null, ratio = 1, nat = null;
    const run = $('#run'), W = $('#rw'), H = $('#rh'), lock = $('#lock'), preset = $('#preset'), q = $('#quality');
    const PRESETS = { 'ig-post': [1080, 1080], 'ig-story': [1080, 1920], 'yt': [1280, 720], 'fb-cover': [820, 312], 'x-post': [1600, 900], 'passport': [413, 531], 'avatar': [400, 400] };
    dropzone(async ([f]) => {
      reset(); $('#after').hidden = true;
      try {
        const im = await decode(f); im.close();
        file = f; nat = { w: im.w, h: im.h }; ratio = im.w / im.h; W.value = im.w; H.value = im.h; preset.value = ''; run.disabled = false;
        show('before', f, `Original · ${im.w}×${im.h} · ${kb(f.size)}`); say('Ready: ' + f.name);
      } catch { file = null; run.disabled = true; $('#before').hidden = true; say('This file could not be read as an image. Try JPG, PNG or WebP.', 'error'); }
    });
    W.addEventListener('input', () => { if (lock.checked && W.value && ratio) H.value = Math.max(1, Math.round(W.value / ratio)); preset.value = ''; });
    H.addEventListener('input', () => { if (lock.checked && H.value && ratio) W.value = Math.max(1, Math.round(H.value * ratio)); preset.value = ''; });
    preset.addEventListener('change', () => { const p = PRESETS[preset.value]; if (p) { W.value = p[0]; H.value = p[1]; lock.checked = false; $('#fitmode').value = 'cover'; } });
    $('#pct').addEventListener('input', e => { if (!nat) return; const v = Number(e.target.value); if (v > 0) { W.value = Math.max(1, Math.round(nat.w * v / 100)); H.value = Math.max(1, Math.round(nat.h * v / 100)); } });
    q.addEventListener('input', () => $('#qval').textContent = q.value + '%');
    run.onclick = async () => {
      if (!file) return say('Choose an image first.', 'error');
      const tw = Math.round(Number(W.value)), th = Math.round(Number(H.value));
      if (!(tw >= 1 && th >= 1)) return say('Enter a width and a height of at least 1 pixel.', 'error');
      run.disabled = true; $('#save').hidden = true; progress(-1); say('Resizing…'); await new Promise(r => setTimeout(r, 30));
      let im;
      try {
        im = await decode(file);
        const mode = $('#fitmode').value; let ow = tw, oh = th, sx = 0, sy = 0, sw = im.w, sh = im.h;
        if (mode === 'contain') { const s = Math.min(tw / im.w, th / im.h); ow = Math.max(1, Math.round(im.w * s)); oh = Math.max(1, Math.round(im.h * s)); }
        else if (mode === 'cover') { const s = Math.max(tw / im.w, th / im.h); sw = tw / s; sh = th / s; sx = (im.w - sw) / 2; sy = (im.h - sh) / 2; }
        if (ow * oh > MAXPX) throw new Error('toobig');
        let type = $('#format').value; if (type === 'keep') type = /png$/i.test(file.type) ? 'image/png' : /webp$/i.test(file.type) ? 'image/webp' : /jpe?g$/i.test(file.type) ? 'image/jpeg' : 'image/png';
        const c = document.createElement('canvas'); c.width = ow; c.height = oh; const x = c.getContext('2d');
        if (type === 'image/jpeg') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, ow, oh); }
        x.imageSmoothingQuality = 'high';
        // step down in halves for sharper results when shrinking a lot
        let src = im.src, cw = im.w, ch = im.h;
        if (ow < sw / 2) { const t = document.createElement('canvas'), k = ow / sw * 2 > 1 ? 1 : .5; t.width = Math.round(im.w * Math.max(k, .5)); t.height = Math.round(im.h * Math.max(k, .5)); t.getContext('2d').drawImage(im.src, 0, 0, t.width, t.height); const f = t.width / im.w; src = t; sx *= f; sy *= f; sw *= f; sh *= f; cw = t.width; ch = t.height; }
        x.drawImage(src, sx, sy, sw, sh, 0, 0, ow, oh);
        const blob = await encodeAs(c, type, Number(q.value) / 100); if (!blob) throw new Error('unsupported');
        show('after', blob, `Result · ${ow}×${oh} · ${kb(blob.size)}`);
        offer(blob, `${base(file.name)}-${ow}x${oh}.${EXT[type]}`);
        say(`Done. Resized from ${im.w}×${im.h} to ${ow}×${oh} pixels (${kb(blob.size)}).`, 'ok');
      } catch (e) {
        console.error(e);
        say(e.message === 'toobig' ? 'That size is too large for this device. Try a smaller width and height.' : e.message === 'unsupported' ? 'Your browser cannot create this format. Choose JPG or PNG.' : 'Could not resize this image. It may be too large for this device.', 'error');
      } finally { if (im) im.close(); progress(null); run.disabled = false; }
    };
  }

  /* ---------- image to PDF ---------- */
  if (tool === 'imgpdf') {
    let files = [];
    const run = $('#run');
    const render = () => {
      const ul = $('#files'); ul.textContent = '';
      files.forEach((f, i) => {
        const li = document.createElement('li'), s = document.createElement('span'); s.textContent = `${i + 1}. ${f.name} · ${kb(f.size)}`; li.append(s);
        [['↑', 'Move up', i === 0, () => files.splice(i - 1, 0, ...files.splice(i, 1))], ['↓', 'Move down', i === files.length - 1, () => files.splice(i + 1, 0, ...files.splice(i, 1))], ['✕', 'Remove', false, () => files.splice(i, 1)]].forEach(([t, label, off, act]) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.disabled = off; b.setAttribute('aria-label', `${label} ${f.name}`); b.onclick = () => { act(); reset(); render(); }; li.append(b);
        });
        ul.append(li);
      });
      run.disabled = !files.length;
    };
    dropzone(list => {
      const imgs = list.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
      reset(); files = files.concat(imgs); render();
      if (imgs.length < list.length) say('Only image files can be added.', 'error');
    });
    run.onclick = async () => {
      if (!files.length) return say('Add at least one image.', 'error');
      run.disabled = true; $('#save').hidden = true; progress(0); say('Preparing…');
      try {
        await loadScript('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js');
        const { PDFDocument } = window.PDFLib, pdf = await PDFDocument.create();
        const size = $('#psize').value, orient = $('#porient').value, margin = Number($('#pmargin').value);
        const SIZES = { a4: [595.28, 841.89], letter: [612, 792] };
        for (let i = 0; i < files.length; i++) {
          say(`Adding image ${i + 1} of ${files.length}…`); progress(Math.round(i / files.length * 100));
          const im = await decode(files[i]), d = fit(im, 3000, 3000 * 3000), alpha = hasAlpha(im);
          const c = paintCanvas(im, d.w, d.h, alpha ? null : '#ffffff'); im.close();
          const blob = await encodeAs(c, alpha ? 'image/png' : 'image/jpeg', .92); if (!blob) throw new Error('encode');
          const bytes = new Uint8Array(await blob.arrayBuffer()), emb = alpha ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
          let pw, ph;
          if (size === 'fit') { pw = emb.width * .75 + margin * 2; ph = emb.height * .75 + margin * 2; }
          else { [pw, ph] = SIZES[size]; const land = orient === 'landscape' || (orient === 'auto' && emb.width > emb.height); if (land) [pw, ph] = [ph, pw]; }
          const page = pdf.addPage([pw, ph]), s = Math.min((pw - margin * 2) / emb.width, (ph - margin * 2) / emb.height), w = emb.width * s, h = emb.height * s;
          page.drawImage(emb, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
          await new Promise(r => setTimeout(r));
        }
        const out = new Blob([await pdf.save()], { type: 'application/pdf' });
        offer(out, files.length === 1 ? base(files[0].name) + '.pdf' : 'images.pdf'); say(`Done. Created a PDF with ${files.length} page${files.length === 1 ? '' : 's'}.`, 'ok');
      } catch (e) {
        console.error(e);
        say(e.message === 'offline' ? 'The PDF library could not load. Check your internet connection and try again.' : 'Could not create the PDF. One of the images may be damaged or too large for this device.', 'error');
      } finally { progress(null); run.disabled = !files.length; }
    };
    render();
  }

  /* ---------- QR code generator ---------- */
  if (tool === 'qr') {
    let kind = 'text', last = null;
    const out = $('#qrcanvas'), esc = v => v.replace(/([\\;,:"])/g, '\\$1');
    const payload = () => {
      if (kind === 'wifi') { const ssid = $('#wssid').value; if (!ssid) return ''; const t = $('#wsec').value; return `WIFI:T:${t};S:${esc(ssid)};${t === 'nopass' ? '' : `P:${esc($('#wpass').value)};`}H:${$('#whidden').checked};;`; }
      if (kind === 'email') { const a = $('#eto').value.trim(); if (!a) return ''; const p = []; if ($('#esub').value) p.push('subject=' + encodeURIComponent($('#esub').value)); if ($('#ebody').value) p.push('body=' + encodeURIComponent($('#ebody').value)); return 'mailto:' + a + (p.length ? '?' + p.join('&') : ''); }
      return $('#qtext').value.trim();
    };
    const draw = () => {
      const text = payload(), px = Number($('#qsize').value);
      $('#save').hidden = true; $('#saveSvg').hidden = true; out.hidden = !text; $('#qrempty').hidden = !!text;
      if (!text) { last = null; return say(''); }
      try {
        const qr = QR.make(text, $('#qecl').value), quiet = Number($('#qquiet').value), n = qr.size + quiet * 2, scale = Math.max(1, Math.floor(px / n)), dim = n * scale;
        const fg = $('#qfg').value, bg = $('#qbg').value; out.width = dim; out.height = dim; const x = out.getContext('2d');
        x.fillStyle = bg; x.fillRect(0, 0, dim, dim); x.fillStyle = fg;
        let path = '';
        for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++) if (qr.modules[r][c]) { x.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale); path += `M${c + quiet} ${r + quiet}h1v1h-1z`; }
        last = { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${bg}"/><path d="${path}" fill="${fg}"/></svg>`, dim };
        out.toBlob(b => { if (!b) return; const a = $('#save'); a.href = objectUrl('qr', b); a.download = 'qr-code.png'; a.hidden = false; a.querySelector('span').textContent = `Download PNG (${dim}×${dim})`; });
        const sv = $('#saveSvg'); sv.href = objectUrl('qrsvg', new Blob([last.svg], { type: 'image/svg+xml' })); sv.download = 'qr-code.svg'; sv.hidden = false;
        const fgL = lum(fg), bgL = lum(bg);
        say(Math.abs(fgL - bgL) < .35 ? 'Low contrast: scanners may struggle. Use a dark code on a light background.' : `QR code ready (version ${qr.version}). Test it with your phone before printing.`, Math.abs(fgL - bgL) < .35 ? 'error' : 'ok');
      } catch { out.hidden = true; say('That is too much text for one QR code. Shorten it or lower the error correction.', 'error'); }
    };
    const lum = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
    $$('[data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; $$('[data-kind]').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== kind); draw(); });
    $$('.panel input,.panel select,.panel textarea').forEach(el => el.addEventListener('input', draw));
    $('#wsec').addEventListener('change', () => { $('#wpassField').hidden = $('#wsec').value === 'nopass'; });
    draw();
  }

  /* ---------- password generator ---------- */
  if (tool === 'password') {
    const SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', num: '0123456789', sym: '!@#$%^&*()-_=+[]{};:,.?' };
    const rnd = n => { const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
    const len = $('#plen'), out = $('#pout');
    const gen = () => {
      const sets = Object.keys(SETS).filter(k => $('#p-' + k).checked).map(k => $('#p-simple').checked ? SETS[k].replace(/[Il1O0o|]/g, '') : SETS[k]);
      if (!sets.length) { out.value = ''; $('#plist').textContent = ''; return say('Choose at least one type of character.', 'error'); }
      const n = Number(len.value), pool = sets.join(''), one = () => {
        const chars = sets.map(s => s[rnd(s.length)]); while (chars.length < n) chars.push(pool[rnd(pool.length)]);
        for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; } // shuffle
        return chars.slice(0, n).join('');
      };
      const first = one(); out.value = first;
      const ul = $('#plist'); ul.textContent = '';
      for (let i = 0; i < 4; i++) { const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'); s.textContent = one(); b.type = 'button'; b.className = 'btn btn-ghost sm'; b.textContent = 'Copy'; b.onclick = () => copy(s.textContent, b); li.append(s, b); ul.append(li); }
      const bits = Math.round(n * Math.log2(pool.length)), label = bits < 50 ? 'Weak' : bits < 70 ? 'Fair' : bits < 100 ? 'Strong' : 'Very strong';
      $('#pmeter').style.width = Math.min(100, bits) + '%'; $('#pmeter').dataset.level = label;
      say(`${label} · about ${bits} bits of randomness`, bits < 50 ? 'error' : 'ok'); $('#plenval').textContent = n;
    };
    const copy = async (text, btn) => { try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch { /* blocked */ } t.remove(); } const old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(() => btn.textContent = old, 1600); };
    $('#run').onclick = gen; len.addEventListener('input', gen); $$('.panel input[type=checkbox]').forEach(c => c.addEventListener('change', gen));
    $('#pcopy').onclick = () => out.value && copy(out.value, $('#pcopy'));
    gen();
  }

  /* ---------- word counter ---------- */
  if (tool === 'words') {
    const t = $('#wtext'), STOP = new Set('the a an and or but of to in on at for with is are was were be it this that as by from not you your we our they their i he she his her its if so do does did have has had will would can could'.split(' '));
    const num = n => n.toLocaleString('en-US'), mins = m => m < 1 ? 'under 1 min' : m < 60 ? Math.round(m) + ' min' : Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min';
    const update = () => {
      const v = t.value, words = v.match(/[\p{L}\p{N}'’-]+/gu) || [];
      const sent = (v.match(/[^.!?…]+[.!?…]+(?=\s|$)|[^.!?…\s][^.!?…]*$/g) || []).filter(x => /[\p{L}\p{N}]/u.test(x)).length;
      const paras = v.split(/\n\s*\n/).filter(x => x.trim()).length;
      $('#c-words').textContent = num(words.length); $('#c-chars').textContent = num([...v].length); $('#c-nospace').textContent = num([...v.replace(/\s/g, '')].length);
      $('#c-sent').textContent = num(sent); $('#c-para').textContent = num(paras);
      $('#c-read').textContent = mins(words.length / 200); $('#c-speak').textContent = mins(words.length / 130);
      const freq = {}; words.map(w => w.toLowerCase().replace(/^['’-]+|['’-]+$/g, '')).filter(w => w.length > 2 && !STOP.has(w)).forEach(w => freq[w] = (freq[w] || 0) + 1);
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6), ul = $('#c-top'); ul.textContent = '';
      top.forEach(([w, n]) => { const li = document.createElement('li'); li.textContent = `${w} · ${n}`; ul.append(li); });
      $('#c-toptitle').hidden = !top.length;
      const lim = Number($('#wlimit').value), L = $('#llabel'), chars = [...v].length;
      L.hidden = !lim; if (lim) { L.textContent = chars <= lim ? `${num(lim - chars)} characters left of ${num(lim)}` : `${num(chars - lim)} characters over the ${num(lim)} limit`; L.className = 'status ' + (chars <= lim ? 'ok' : 'error'); }
    };
    t.addEventListener('input', update); $('#wlimit').addEventListener('change', update);
    const cases = { upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), title: s => s.toLowerCase().replace(/(^|[\s(\-"“])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), sentence: s => s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) };
    $$('[data-case]').forEach(b => b.onclick = () => { t.value = cases[b.dataset.case](t.value); update(); });
    $('#wclear').onclick = () => { t.value = ''; update(); t.focus(); };
    $('#wcopy').onclick = async b => { const btn = $('#wcopy'); try { await navigator.clipboard.writeText(t.value); btn.textContent = 'Copied ✓'; } catch { t.select(); btn.textContent = 'Press Ctrl+C to copy'; } setTimeout(() => btn.textContent = 'Copy text', 1800); };
    update();
  }

  /* ---------- calculator ---------- */
  if (tool === 'calc') {
    const fmt = n => Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 6 }) : '—';
    const tabs = $$('[role=tab]');
    tabs.forEach(t => t.onclick = () => {
      tabs.forEach(x => x.setAttribute('aria-selected', x === t));
      $$('[role=tabpanel]').forEach(p => p.hidden = p.id !== t.getAttribute('aria-controls'));
    });

    // safe expression parser (no eval)
    function evaluate(src) {
      const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').match(/\d*\.?\d+(?:e[+-]?\d+)?|\d+\.|[-+*/()%]|\S/g) || [];
      let i = 0;
      const expr = () => { let v = term().v; while (t[i] === '+' || t[i] === '-') { const op = t[i++], r = term(); const d = r.pct ? v * r.v : r.v; v = op === '+' ? v + d : v - d; } return v; };
      const term = () => { let a = factor(); while (t[i] === '*' || t[i] === '/') { const op = t[i++], b = factor(); a = { v: op === '*' ? a.v * b.v : a.v / b.v, pct: false }; } return a; };
      const factor = () => {
        if (t[i] === '-') { i++; const f = factor(); return { v: -f.v, pct: f.pct }; }
        if (t[i] === '+') { i++; return factor(); }
        let v;
        if (t[i] === '(') { i++; v = expr(); if (t[i++] !== ')') throw 0; }
        else { v = Number(t[i++]); if (Number.isNaN(v)) throw 0; }
        let pct = false; while (t[i] === '%') { i++; v /= 100; pct = true; }
        return { v, pct };
      };
      const v = expr(); if (i !== t.length || !Number.isFinite(v)) throw 0;
      return Number(v.toPrecision(12));
    }
    const screen = $('#screen'), history = $('#history');
    let fresh = false;
    const press = k => {
      if (k === 'C') { screen.value = ''; history.textContent = ''; }
      else if (k === '⌫') screen.value = screen.value.slice(0, -1);
      else if (k === '=') {
        if (!screen.value) return;
        try { const r = evaluate(screen.value); history.textContent = screen.value + ' ='; screen.value = String(r); fresh = true; return; }
        catch { history.textContent = 'Check the expression (you cannot divide by zero)'; }
      } else { if (fresh && /[\d.(]/.test(k)) screen.value = ''; screen.value += k; }
      fresh = false; screen.scrollLeft = screen.scrollWidth;
    };
    $$('.keys button').forEach(b => b.onclick = () => press(b.dataset.k));
    document.addEventListener('keydown', e => {
      if (!$('#p-basic') || $('#p-basic').hidden || e.ctrlKey || e.metaKey || e.target.closest('form.search') || e.target.matches('button,a')) return;
      const k = e.key === 'Enter' ? '=' : e.key === 'Backspace' ? '⌫' : e.key === 'Escape' ? 'C' : e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key === '-' ? '−' : e.key;
      if (/^[\d.()+%=×÷−⌫C]$/.test(k)) { e.preventDefault(); press(k); }
    });

    const val = id => { const v = $('#' + id).value; return v === '' ? NaN : Number(v); };
    const form = (id, fn) => $('#' + id) && $('#' + id).addEventListener('submit', e => {
      e.preventDefault();
      const out = e.target.querySelector('.status');
      try { out.textContent = fn(); out.className = 'status ok'; }
      catch (err) { out.textContent = err.message; out.className = 'status error'; }
    });
    const need = (...v) => { if (v.some(x => Number.isNaN(x))) throw new Error('Fill in all the fields.'); };
    form('pctForm', () => {
      const a = val('pa'), b = val('pb'), m = $('#pm').value; need(a, b);
      if (m === 'of') return `${fmt(a)}% of ${fmt(b)} = ${fmt(a * b / 100)}`;
      if (b === 0) throw new Error('The second number cannot be zero here.');
      if (m === 'is') return `${fmt(a)} is ${fmt(a / b * 100)}% of ${fmt(b)}`;
      if (a === 0) throw new Error('The starting number cannot be zero.');
      return `Change from ${fmt(a)} to ${fmt(b)}: ${fmt((b - a) / Math.abs(a) * 100)}%`;
    });
    form('discForm', () => {
      const p = val('dp'), d = val('dd'), t = val('dt') || 0; need(p, d);
      if (p < 0 || d < 0 || d > 100 || t < 0) throw new Error('Use a positive price and a discount from 0 to 100.');
      const net = p * (1 - d / 100);
      return `You pay ${fmt(net * (1 + t / 100))} · You save ${fmt(p - net)}`;
    });
    form('loanForm', () => {
      const p = val('lp'), rate = val('lr'), n = val('ln'); need(p, rate, n);
      if (p <= 0 || rate < 0 || n < 1 || !Number.isInteger(n)) throw new Error('Enter a positive amount, a rate of 0 or more and whole months.');
      const r = rate / 1200, m = r ? p * r / (1 - (1 + r) ** -n) : p / n;
      return `Monthly payment: ${fmt(+m.toFixed(2))} · Total paid: ${fmt(+(m * n).toFixed(2))} · Interest: ${fmt(+(m * n - p).toFixed(2))}`;
    });
    form('ageForm', () => {
      const a = $('#born').value, b = $('#on').value;
      if (!a || !b) throw new Error('Choose both dates.');
      const s = new Date(a + 'T00:00:00Z'), e = new Date(b + 'T00:00:00Z');
      if (s > e) throw new Error('The first date must be before the second.');
      const addMonths = k => { const y = s.getUTCFullYear(), m = s.getUTCMonth() + k; const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m, Math.min(s.getUTCDate(), last))); };
      let months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth();
      if (addMonths(months) > e) months--;
      const days = Math.round((e - addMonths(months)) / 864e5);
      const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
      return `${pl(Math.floor(months / 12), "year")}, ${pl(months % 12, "month")}, ${pl(days, "day")} · ${fmt(Math.round((e - s) / 864e5))} days in total`;
    });
    const today = new Date(); if ($('#on')) $('#on').value = new Date(today - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const UNITS = {
      Length: { Metre: 1, Kilometre: 1000, Centimetre: .01, Millimetre: .001, Mile: 1609.344, Foot: .3048, Inch: .0254 },
      Weight: { Kilogram: 1, Gram: .001, Pound: .45359237, Ounce: .028349523125 },
      'File size': { Byte: 1, 'KB (1024)': 1024, 'MB (1024²)': 1048576, 'GB (1024³)': 1073741824 },
      Temperature: { Celsius: 0, Fahrenheit: 0, Kelvin: 0 }
    };
    const kind = $('#ukind'), from = $('#ufrom'), to = $('#uto');
    if (kind) Object.keys(UNITS).forEach(k => kind.add(new Option(k)));
    const fill = () => { [from, to].forEach((s, i) => { s.length = 0; Object.keys(UNITS[kind.value]).forEach(u => s.add(new Option(u))); s.selectedIndex = i; }); };
    if (kind) { kind.onchange = fill; fill(); }
    form('unitForm', () => {
      const v = val('uval'); need(v);
      let r;
      if (kind.value === 'Temperature') {
        const c = from.value === 'Celsius' ? v : from.value === 'Fahrenheit' ? (v - 32) * 5 / 9 : v - 273.15;
        r = to.value === 'Celsius' ? c : to.value === 'Fahrenheit' ? c * 9 / 5 + 32 : c + 273.15;
      } else r = v * UNITS[kind.value][from.value] / UNITS[kind.value][to.value];
      return `${fmt(v)} ${from.value} = ${fmt(r)} ${to.value}`;
    });
  }
})();
