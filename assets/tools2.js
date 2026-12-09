/* Extra tools. Everything runs in the browser; nothing is uploaded. */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const tool = document.body.dataset.tool;
  const MAXPX = 16e6;
  const kb = n => n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  const base = name => (name || 'file').replace(/\.[^.]+$/, '') || 'file';
  const say = (text, kind = '') => { const s = $('#status'); if (!s) return; s.className = 'status ' + kind; s.textContent = text; };
  const progress = v => { const b = $('#bar'); if (!b) return; b.hidden = v === null; b.classList.toggle('indef', v === -1); b.firstElementChild.style.width = v >= 0 ? v + '%' : ''; };
  const urls = {};
  const objectUrl = (key, blob) => { if (urls[key]) URL.revokeObjectURL(urls[key]); return urls[key] = URL.createObjectURL(blob); };
  const offer = (id, blob, name) => {
    const a = $('#' + id); if (!a) return;
    a.href = objectUrl(id, blob); a.download = name; a.hidden = false;
    a.querySelector('span').textContent = `Download ${name} (${kb(blob.size)})`;
    a.classList.add('btn-primary'); a.classList.remove('btn-ghost');
    try { a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browser */ }
  };
  const hide = id => { const a = $('#' + id); if (a) a.hidden = true; };
  const toBlob = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('encode')), type, q));
  const flash = (btn, text) => { const old = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1400); };
  const copyText = async (text, btn) => {
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch { /* ignore */ } t.remove(); }
    if (btn) flash(btn, 'Copied');
  };
  function dropzone(onFiles) {
    const zone = $('.drop'), input = $('#file');
    if (!zone || !input) return;
    input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
    ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); });
    ['dragover', 'drop'].forEach(t => addEventListener(t, e => e.preventDefault()));
  }
  const loadScript = src => new Promise((ok, no) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.append(s);
  });
  // Decode an image file to a canvas (respects phone rotation, caps huge photos)
  async function toCanvas(file, maxW) {
    let src, w, h, url = null;
    if (window.createImageBitmap) {
      try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; } catch { src = null; }
    }
    if (!src) {
      url = URL.createObjectURL(file);
      src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('decode')); im.src = url; });
      w = src.naturalWidth; h = src.naturalHeight;
    }
    if (!w || !h) throw new Error('decode');
    let s = maxW && maxW < w ? maxW / w : 1;
    if (w * h * s * s > MAXPX) s = Math.sqrt(MAXPX / (w * h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    if (src.close) src.close();
    if (url) URL.revokeObjectURL(url);
    return c;
  }
  const typeOf = (file, mode) => {
    if (mode && mode !== 'keep') return mode;
    return /jpe?g|png|webp/.test(file.type) ? file.type : 'image/png';
  };
  const extOf = t => t === 'image/jpeg' ? 'jpg' : t === 'image/webp' ? 'webp' : 'png';
  const fmtNum = (n, loc = 'en-US', d = 2) => Number.isFinite(n) ? n.toLocaleString(loc, { maximumFractionDigits: d }) : '—';
  window.TMD = { $, $$, say, progress, offer, hide, toBlob, copyText, dropzone, loadScript, toCanvas, base, kb, extOf, objectUrl, typeOf, flash };

  /* ============ IMAGE CROPPER ============ */
  if (tool === 'crop') {
    const cv = $('#cropcanvas'), ctx = cv.getContext('2d'), box = $('#cropbox'), stage = $('#cropstage');
    let file = null, b = { x: 0, y: 0, w: 0, h: 0 }, ratio = 0;
    const scale = () => cv.clientWidth / cv.width;
    const paintBox = () => {
      const s = scale();
      box.style.left = b.x * s + 'px'; box.style.top = b.y * s + 'px'; box.style.width = b.w * s + 'px'; box.style.height = b.h * s + 'px';
      $('#cropsize').textContent = `${Math.round(b.w)} × ${Math.round(b.h)} px`;
    };
    const fitBox = () => {
      const W = cv.width, H = cv.height;
      if (ratio) { let w = W * .9, h = w / ratio; if (h > H * .9) { h = H * .9; w = h * ratio; } b = { w, h, x: (W - w) / 2, y: (H - h) / 2 }; }
      else b = { x: W * .05, y: H * .05, w: W * .9, h: H * .9 };
      paintBox();
    };
    const setCanvas = c => { cv.width = c.width; cv.height = c.height; ctx.drawImage(c, 0, 0); fitBox(); };
    const snapshot = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; };
    const transform = fn => { if (!file) return; const src = snapshot(); const out = fn(src); setCanvas(out); hide('save'); say(''); };
    const rot = dir => transform(src => { const c = document.createElement('canvas'); c.width = src.height; c.height = src.width; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(dir * Math.PI / 2); x.drawImage(src, -src.width / 2, -src.height / 2); return c; });
    const flip = h => transform(src => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.translate(h ? c.width : 0, h ? 0 : c.height); x.scale(h ? -1 : 1, h ? 1 : -1); x.drawImage(src, 0, 0); return c; });
    $('#rotL').onclick = () => rot(-1); $('#rotR').onclick = () => rot(1);
    $('#flipH').onclick = () => flip(true); $('#flipV').onclick = () => flip(false);
    $('#cropReset').onclick = () => { if (file) { fitBox(); hide('save'); } };
    $('#cr-ratio').onchange = e => { ratio = parseFloat(e.target.value) || 0; if (file) fitBox(); };
    dropzone(async files => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) return say('Please choose an image file (JPG, PNG or WebP).', 'error');
      try { progress(-1); say('Opening image…'); const c = await toCanvas(f); file = f; setCanvas(c); stage.hidden = false; $('#cropwrap').hidden = false; $('#run').disabled = false; hide('save'); say(`${f.name} · ${c.width} × ${c.height} px. Drag the box to choose the area.`, 'ok'); }
      catch { say('This image could not be opened. Try a JPG, PNG or WebP file.', 'error'); }
      progress(null);
    });
    // drag and resize
    let drag = null;
    const pos = e => { const r = cv.getBoundingClientRect(), s = cv.width / r.width; return { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s }; };
    box.addEventListener('pointerdown', e => {
      e.preventDefault(); box.setPointerCapture(e.pointerId);
      const p = pos(e), h = e.target.dataset.h;
      drag = { mode: h || 'move', dx: p.x - b.x, dy: p.y - b.y };
    });
    box.addEventListener('pointermove', e => {
      if (!drag) return;
      const p = pos(e), W = cv.width, H = cv.height;
      if (drag.mode === 'move') { b.x = Math.min(Math.max(0, p.x - drag.dx), W - b.w); b.y = Math.min(Math.max(0, p.y - drag.dy), H - b.h); }
      else {
        const m = drag.mode, fx = m.includes('l') ? b.x + b.w : b.x, fy = m.includes('t') ? b.y + b.h : b.y;
        const px = Math.min(Math.max(0, p.x), W), py = Math.min(Math.max(0, p.y), H);
        let w = Math.max(24, Math.abs(px - fx)), h = Math.max(24, Math.abs(py - fy));
        w = Math.min(w, m.includes('l') ? fx : W - fx); h = Math.min(h, m.includes('t') ? fy : H - fy);
        if (ratio) { if (w / h > ratio) w = h * ratio; else h = w / ratio; }
        b = { x: m.includes('l') ? fx - w : fx, y: m.includes('t') ? fy - h : fy, w, h };
      }
      paintBox();
    });
    const end = () => { drag = null; };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    addEventListener('resize', () => { if (file) paintBox(); });
    $('#run').onclick = async () => {
      if (!file) return;
      try {
        const out = document.createElement('canvas'); out.width = Math.max(1, Math.round(b.w)); out.height = Math.max(1, Math.round(b.h));
        out.getContext('2d').drawImage(cv, Math.round(b.x), Math.round(b.y), out.width, out.height, 0, 0, out.width, out.height);
        const type = typeOf(file, $('#format').value);
        const blob = await toBlob(out, type, .92);
        offer('save', blob, `${base(file.name)}-cropped.${extOf(type)}`);
        say(`Cropped to ${out.width} × ${out.height} px.`, 'ok');
      } catch { say('Could not crop this image. Try a smaller area or a different format.', 'error'); }
    };
  }

  /* ============ PASSPORT PHOTO MAKER ============ */
  if (tool === 'passport') {
    const SIZES = { '35x45': [35, 45], '51x51': [51, 51], '50x70': [50, 70], '33x48': [33, 48], '25x35': [25, 35], '40x50': [40, 50] };
    let img = null, name = 'photo';
    const cv = $('#ppcanvas'), ctx = cv.getContext('2d');
    const dims = () => {
      let w, h;
      if ($('#ppsize').value === 'custom') { w = parseFloat($('#ppw').value) || 35; h = parseFloat($('#pph').value) || 45; }
      else [w, h] = SIZES[$('#ppsize').value];
      w = Math.min(Math.max(w, 10), 100); h = Math.min(Math.max(h, 10), 100);
      return { w, h, pw: Math.round(w / 25.4 * 300), ph: Math.round(h / 25.4 * 300) };
    };
    const bg = () => $('#ppbg').value === 'custom' ? $('#ppcolor').value : $('#ppbg').value;
    function draw(c, pw, ph) {
      c.width = pw; c.height = ph;
      const x = c.getContext('2d'); x.fillStyle = bg(); x.fillRect(0, 0, pw, ph);
      if (!img) return;
      const zoom = parseFloat($('#ppzoom').value) / 100, ox = parseFloat($('#ppx').value) / 100, oy = parseFloat($('#ppy').value) / 100;
      const s = Math.max(pw / img.width, ph / img.height) * zoom;
      const dw = img.width * s, dh = img.height * s;
      const dx = (pw - dw) / 2 + ox * (dw - pw) / 2, dy = (ph - dh) / 2 + oy * (dh - ph) / 2;
      x.drawImage(img, dx, dy, dw, dh);
    }
    const preview = () => { const d = dims(); draw(cv, d.pw, d.ph); $('#ppinfo').textContent = `${d.w} × ${d.h} mm · ${d.pw} × ${d.ph} px at 300 dpi`; };
    $$('#ppsize,#ppbg,#ppcolor,#ppzoom,#ppx,#ppy,#ppw,#pph').forEach(el => el.addEventListener('input', () => {
      $('#ppcustom').hidden = $('#ppsize').value !== 'custom'; $('#ppcolorf').hidden = $('#ppbg').value !== 'custom';
      $('#ppzv').textContent = $('#ppzoom').value + '%'; hide('save'); hide('saveSheet'); preview();
    }));
    dropzone(async files => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) return say('Please choose a photo (JPG, PNG or WebP).', 'error');
      try { progress(-1); say('Opening photo…'); img = await toCanvas(f, 3000); name = base(f.name); $('#ppwrap').hidden = false; $('#run').disabled = false; hide('save'); hide('saveSheet'); preview(); say('Use the sliders to centre the face. The head should fill about 70% of the height.', 'ok'); }
      catch { say('This photo could not be opened. Try a JPG or PNG file.', 'error'); }
      progress(null);
    });
    const encode = async (c, target) => {
      let q = .95, blob = await toBlob(c, 'image/jpeg', q);
      while (target && blob.size > target * 1024 && q > .3) { q -= .07; blob = await toBlob(c, 'image/jpeg', q); }
      return blob;
    };
    $('#run').onclick = async () => {
      if (!img) return;
      try {
        progress(-1); say('Creating your photo…');
        const d = dims(), target = parseInt($('#pptarget').value, 10) || 0;
        const one = document.createElement('canvas'); draw(one, d.pw, d.ph);
        const blob = await encode(one, target);
        offer('save', blob, `${name}-passport-${d.w}x${d.h}mm.jpg`);
        // print sheet
        const paper = $('#pppaper').value === 'a4' ? [2480, 3508] : [1200, 1800];
        const gap = 24, margin = 40;
        const cols = Math.max(1, Math.floor((paper[0] - margin * 2 + gap) / (d.pw + gap))), rows = Math.max(1, Math.floor((paper[1] - margin * 2 + gap) / (d.ph + gap)));
        const sheet = document.createElement('canvas'); sheet.width = paper[0]; sheet.height = paper[1];
        const sx = sheet.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(0, 0, sheet.width, sheet.height);
        const gw = cols * d.pw + (cols - 1) * gap, gh = rows * d.ph + (rows - 1) * gap;
        const ox = Math.round((sheet.width - gw) / 2), oy = Math.round((sheet.height - gh) / 2);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = ox + c * (d.pw + gap), y = oy + r * (d.ph + gap); sx.drawImage(one, x, y); sx.strokeStyle = '#bbb'; sx.lineWidth = 1; sx.strokeRect(x - .5, y - .5, d.pw + 1, d.ph + 1); }
        offer('saveSheet', await toBlob(sheet, 'image/jpeg', .92), `${name}-print-sheet-${cols * rows}-photos.jpg`);
        say(`Done. Your print sheet fits ${cols * rows} photos.`, 'ok');
      } catch { say('Could not create the photo. Try a smaller photo.', 'error'); }
      progress(null);
    };
    preview();
  }

  /* ============ IMAGE TO TEXT (OCR) ============ */
  if (tool === 'ocr') {
    let file = null;
    const out = $('#ocrout');
    dropzone(files => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) return say('Please choose an image (JPG, PNG or WebP).', 'error');
      file = f; $('#run').disabled = false; hide('save'); out.value = '';
      const fig = $('#before'); fig.hidden = false; fig.querySelector('img').src = objectUrl('before', f); fig.querySelector('figcaption').textContent = `${f.name} · ${kb(f.size)}`;
      say('Photo ready. Choose the language and press Extract text.', 'ok');
    });
    $('#run').onclick = async () => {
      if (!file) return;
      $('#run').disabled = true; out.value = ''; hide('save');
      try {
        say('Loading the text reader (first time only)…'); progress(-1);
        await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
        const c = await toCanvas(file, 2600);
        const blob = await toBlob(c, 'image/png');
        const worker = await Tesseract.createWorker($('#ocrlang').value, 1, {
          logger: m => {
            if (m.status === 'recognizing text') { progress(Math.round(m.progress * 100)); say(`Reading text… ${Math.round(m.progress * 100)}%`); }
            else say(m.status.replace(/^./, ch => ch.toUpperCase()) + '…');
          }
        });
        const res = await worker.recognize(blob);
        await worker.terminate();
        const text = res.data.text.trim();
        out.value = text;
        if (text) {
          offer('save', new Blob([text], { type: 'text/plain;charset=utf-8' }), `${base(file.name)}.txt`);
          say(`Done. ${text.split(/\s+/).filter(Boolean).length} words found. Check the text for small mistakes.`, 'ok');
        } else say('No text was found. Try a sharper, well-lit photo and the right language.', 'error');
      } catch (e) {
        say(e && e.message === 'offline' ? 'The text reader could not be downloaded. Check your internet connection and try again.' : 'Could not read this image. Try a clearer photo.', 'error');
      }
      progress(null); $('#run').disabled = false;
    };
    $('#ocrcopy').onclick = e => { if (out.value) copyText(out.value, e.currentTarget); };
  }

  /* ============ TEXT CASE CONVERTER + FANCY TEXT ============ */
  if (tool === 'textcase') {
    const inp = $('#tc-in');
    const words = s => s.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    const CASES = {
      upper: s => s.toUpperCase(),
      lower: s => s.toLowerCase(),
      title: s => s.toLowerCase().replace(/(^|[\s\-–—(["'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
      sentence: s => s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
      camel: s => words(s).map((w, i) => i ? cap(w) : w.toLowerCase()).join(''),
      pascal: s => words(s).map(cap).join(''),
      snake: s => words(s).map(w => w.toLowerCase()).join('_'),
      constant: s => words(s).map(w => w.toUpperCase()).join('_'),
      kebab: s => words(s).map(w => w.toLowerCase()).join('-'),
      alternate: s => [...s].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join(''),
      toggle: s => [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
      spaces: s => s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim(),
      breaks: s => s.replace(/\s*\n+\s*/g, ' ').trim(),
      sort: s => s.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'),
      dedupe: s => [...new Set(s.split('\n'))].join('\n'),
      reverse: s => [...s].reverse().join('')
    };
    const stats = () => { const t = inp.value; $('#tc-stats').textContent = `${t.length} characters · ${(t.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length} words`; };
    $$('[data-case]').forEach(b => b.onclick = () => { inp.value = CASES[b.dataset.case](inp.value); stats(); fancy(); inp.focus(); });
    $('#tc-copy').onclick = e => { if (inp.value) copyText(inp.value, e.currentTarget); };
    $('#tc-clear').onclick = () => { inp.value = ''; stats(); fancy(); inp.focus(); };
    // fancy text (Unicode styles)
    const range = (up, lo, dg, ex = {}) => s => [...s].map(ch => {
      if (ex[ch]) return ex[ch];
      const c = ch.codePointAt(0);
      if (c >= 65 && c <= 90 && up) return String.fromCodePoint(up + c - 65);
      if (c >= 97 && c <= 122 && lo) return String.fromCodePoint(lo + c - 97);
      if (c >= 48 && c <= 57 && dg) return String.fromCodePoint(dg + c - 48);
      return ch;
    }).join('');
    const SMALL = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';
    const circ = s => [...s].map(ch => { const c = ch.codePointAt(0); return c >= 65 && c <= 90 ? String.fromCodePoint(0x24B6 + c - 65) : c >= 97 && c <= 122 ? String.fromCodePoint(0x24D0 + c - 97) : c >= 49 && c <= 57 ? String.fromCodePoint(0x2460 + c - 49) : c === 48 ? '⓪' : ch; }).join('');
    const FANCY = [
      ['Bold', range(0x1D400, 0x1D41A, 0x1D7CE)],
      ['Italic', range(0x1D434, 0x1D44E, 0, { h: 'ℎ' })],
      ['Bold italic', range(0x1D468, 0x1D482, 0x1D7CE)],
      ['Script', range(0x1D4D0, 0x1D4EA, 0x1D7CE)],
      ['Gothic', range(0x1D56C, 0x1D586, 0x1D7CE)],
      ['Double-struck', range(0x1D538, 0x1D552, 0x1D7D8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })],
      ['Monospace', range(0x1D670, 0x1D68A, 0x1D7F6)],
      ['Sans bold', range(0x1D5D4, 0x1D5EE, 0x1D7EC)],
      ['Circled', circ],
      ['Small caps', s => [...s].map(ch => { const c = ch.toLowerCase().codePointAt(0); return c >= 97 && c <= 122 ? SMALL[c - 97] : ch; }).join('')],
      ['Underline', s => [...s].map(ch => ch === ' ' ? ch : ch + '\u0332').join('')],
      ['Strikethrough', s => [...s].map(ch => ch === ' ' ? ch : ch + '\u0336').join('')]
    ];
    const list = $('#fancy');
    FANCY.forEach(([n]) => { const r = document.createElement('div'); r.className = 'frow'; r.innerHTML = '<small></small><span></span><button type="button" class="btn btn-ghost">Copy</button>'; r.firstChild.textContent = n; list.append(r); });
    function fancy() {
      const t = inp.value.split('\n')[0].slice(0, 200) || 'Your text here';
      [...list.children].forEach((r, i) => { const v = FANCY[i][1](t); r.children[1].textContent = v; r.children[2].onclick = e => copyText(v, e.currentTarget); });
    }
    inp.addEventListener('input', () => { stats(); fancy(); });
    stats(); fancy();
  }

  /* ============ ADD WATERMARK ============ */
  if (tool === 'watermark') {
    let base0 = null, logo = null, name = 'photo', type = 'image/png';
    const cv = $('#wmcanvas');
    const mode = () => $('#wmmode').value;
    function paint(c, W, H) {
      c.width = W; c.height = H; const x = c.getContext('2d');
      x.drawImage(base0, 0, 0, W, H);
      const op = parseInt($('#wmop').value, 10) / 100, size = parseInt($('#wmsize').value, 10) / 100, rot = parseInt($('#wmrot').value, 10) * Math.PI / 180, pos = $('#wmpos').value;
      x.globalAlpha = op;
      let w, h, drawFn;
      if (mode() === 'text') {
        const t = $('#wmtext').value || 'Watermark', fs = Math.max(8, W * size * .5);
        x.font = `${$('#wmbold').checked ? '700 ' : ''}${fs}px ${$('#wmfont').value}`;
        w = x.measureText(t).width; h = fs;
        x.fillStyle = $('#wmcolor').value; x.textAlign = 'center'; x.textBaseline = 'middle';
        if ($('#wmshadow').checked) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * .12; }
        drawFn = () => x.fillText(t, 0, 0);
      } else {
        if (!logo) { x.globalAlpha = 1; return; }
        w = W * size; h = w * logo.height / logo.width;
        drawFn = () => x.drawImage(logo, -w / 2, -h / 2, w, h);
      }
      const at = (cx, cy) => { x.save(); x.translate(cx, cy); x.rotate(rot); drawFn(); x.restore(); };
      if (pos === 'tile') {
        const gx = Math.max(w * 1.6, 60), gy = Math.max(h * 3.2, 60);
        for (let r = -1, yy = 0; yy < H + gy; r++, yy = r * gy) for (let cx = (r % 2 ? gx / 2 : 0) - gx; cx < W + gx; cx += gx) at(cx, yy);
      } else {
        const m = Math.max(w, h) * .15 + W * .02, px = pos.includes('l') ? w / 2 + m : pos.includes('r') ? W - w / 2 - m : W / 2, py = pos.includes('t') ? h / 2 + m : pos.includes('b') ? H - h / 2 - m : H / 2;
        at(px, py);
      }
      x.globalAlpha = 1; x.shadowBlur = 0;
    }
    const preview = () => {
      if (!base0) return;
      const W = Math.min(base0.width, 900), H = Math.round(base0.height * W / base0.width);
      paint(cv, W, H);
      $('#wmop-v').textContent = $('#wmop').value + '%'; $('#wmsize-v').textContent = $('#wmsize').value + '%'; $('#wmrot-v').textContent = $('#wmrot').value + '°';
      hide('save');
    };
    const syncMode = () => { const t = mode() === 'text'; $$('.wm-text').forEach(e => e.hidden = !t); $$('.wm-logo').forEach(e => e.hidden = t); };
    $$('#wmmode,#wmtext,#wmfont,#wmbold,#wmshadow,#wmcolor,#wmpos,#wmop,#wmsize,#wmrot').forEach(el => el.addEventListener('input', () => { syncMode(); preview(); }));
    $('#wmlogo').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { logo = await toCanvas(f, 1200); preview(); } catch { say('The logo image could not be opened.', 'error'); }
    });
    dropzone(async files => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) return say('Please choose a photo (JPG, PNG or WebP).', 'error');
      try { progress(-1); say('Opening photo…'); base0 = await toCanvas(f); name = base(f.name); type = typeOf(f, 'keep'); $('#wmwrap').hidden = false; $('#run').disabled = false; syncMode(); preview(); say('Adjust the watermark, then press Add watermark and download.', 'ok'); }
      catch { say('This photo could not be opened. Try a JPG or PNG file.', 'error'); }
      progress(null);
    });
    $('#run').onclick = async () => {
      if (!base0) return;
      try {
        progress(-1); say('Creating the full-size image…');
        const c = document.createElement('canvas'); paint(c, base0.width, base0.height);
        const outType = $('#wmformat').value === 'keep' ? type : $('#wmformat').value;
        offer('save', await toBlob(c, outType, .93), `${name}-watermarked.${extOf(outType)}`);
        say('Done. Your watermarked image is ready.', 'ok');
      } catch { say('Could not create the image. Try a smaller photo.', 'error'); }
      progress(null);
    };
    syncMode();
  }

  /* ============ TEXT TO SPEECH ============ */
  if (tool === 'tts') {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) {
      $('#ttswrap').hidden = true; say('Your browser does not support text to speech. Try Chrome, Edge, Safari or Firefox.', 'error');
    } else {
      const sel = $('#ttsvoice'); let voices = [];
      const load = () => {
        voices = synth.getVoices().sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
        sel.length = 0; sel.add(new Option('Automatic (match the text)', 'auto'));
        voices.forEach((v, i) => sel.add(new Option(`${v.name} (${v.lang})`, i)));
      };
      load(); synth.onvoiceschanged = load;
      const pick = text => {
        if (sel.value !== 'auto') return voices[+sel.value];
        const lang = /[\u0900-\u097F]/.test(text) ? 'hi' : /[\u0600-\u06FF]/.test(text) ? 'ar' : /[\u0980-\u09FF]/.test(text) ? 'bn' : /[\u0B80-\u0BFF]/.test(text) ? 'ta' : /[\u3040-\u30FF]/.test(text) ? 'ja' : /[\u4E00-\u9FFF]/.test(text) ? 'zh' : (navigator.language || 'en').slice(0, 2);
        return voices.find(v => v.lang.toLowerCase().startsWith(lang)) || voices.find(v => v.default) || voices[0];
      };
      const chunks = t => (t.match(/[^.!?।\n]+[.!?।]*\s*/g) || [t]).reduce((a, s) => { const l = a[a.length - 1]; if (l && (l + s).length < 220) a[a.length - 1] = l + s; else a.push(s); return a; }, []);
      const out = [['#ttsrate', '#ttsrate-v', v => v + '×'], ['#ttspitch', '#ttspitch-v', v => v], ['#ttsvol', '#ttsvol-v', v => Math.round(v * 100) + '%']];
      out.forEach(([i, o, f]) => { const el = $(i); const upd = () => { $(o).textContent = f(el.value); }; el.addEventListener('input', upd); upd(); });
      const stop = () => { synth.cancel(); say(''); };
      $('#ttsplay').onclick = () => {
        const text = $('#tts-in').value.trim();
        if (!text) return say('Type or paste some text first.', 'error');
        synth.cancel();
        const v = pick(text), parts = chunks(text);
        parts.forEach((p, i) => {
          const u = new SpeechSynthesisUtterance(p);
          if (v) { u.voice = v; u.lang = v.lang; }
          u.rate = +$('#ttsrate').value; u.pitch = +$('#ttspitch').value; u.volume = +$('#ttsvol').value;
          if (i === parts.length - 1) u.onend = () => say('Finished.', 'ok');
          u.onerror = e => { if (e.error && e.error !== 'canceled' && e.error !== 'interrupted') say('Could not play this text. Try another voice.', 'error'); };
          synth.speak(u);
        });
        say('Speaking…', 'ok');
      };
      $('#ttspause').onclick = () => { if (synth.speaking && !synth.paused) { synth.pause(); say('Paused.'); } };
      $('#ttsresume').onclick = () => { if (synth.paused) { synth.resume(); say('Speaking…', 'ok'); } };
      $('#ttsstop').onclick = stop;
      addEventListener('pagehide', () => synth.cancel());
      const tc = () => { $('#tts-count').textContent = `${$('#tts-in').value.length} characters`; };
      $('#tts-in').addEventListener('input', tc); tc();
    }
  }

  /* ============ TYPING SPEED TEST ============ */
  if (tool === 'typing') {
    const PASSAGES = [
      'The quick brown fox jumps over the lazy dog while the morning sun rises above the quiet hills and the first birds begin to sing.',
      'Good habits are built one small step at a time, so practise a little every day and you will be surprised how quickly your speed and accuracy improve.',
      'A clear desk and a calm mind make any task easier, which is why many people tidy their workspace before they begin an important piece of work.',
      'Travelling by train gives you time to read, think and watch the world pass by, and the journey often turns out to be as memorable as the destination.',
      'When you type, keep your wrists relaxed, your back straight and your eyes on the screen instead of the keys, and let your fingers find their way.',
      'Online tools save hours every week because they turn long, boring jobs into a few quick taps that anyone can learn without reading a manual.',
      'Rain tapped softly on the window as she wrote her letter, choosing each word carefully so that her friend would feel close even from far away.',
      'A good password is long, random and different for every account, and a password manager can remember all of them so you only need to recall one.',
      'The market was full of colour and noise, with fresh fruit stacked in neat pyramids, bright cloth hanging from ropes and traders calling out their best prices.',
      'Learning to type without looking at the keyboard is one of the most useful skills you can gain, and it only takes a few weeks of steady practice.'
    ];
    const text = $('#ty-text'), inp = $('#ty-in');
    let target = '', started = false, timer = null, left = 60, total = 60, startAt = 0, done = false;
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const best = () => { try { return parseInt(localStorage.getItem('tmd-typing-best') || '0', 10); } catch { return 0; } };
    const saveBest = v => { try { localStorage.setItem('tmd-typing-best', String(v)); } catch { /* storage blocked */ } };
    function prep() {
      clearInterval(timer); started = false; done = false;
      total = left = parseInt($('#ty-time').value, 10);
      target = shuffle(PASSAGES).join(' ');
      text.innerHTML = ''; [...target].forEach(c => { const s = document.createElement('span'); s.textContent = c; text.append(s); });
      text.scrollTop = 0; text.firstChild.className = 'cur';
      inp.value = ''; inp.disabled = false; inp.focus();
      $('#ty-left').textContent = left; $('#ty-wpm').textContent = 0; $('#ty-acc').textContent = '100%'; $('#ty-err').textContent = 0;
      $('#ty-result').hidden = true; $('#ty-best').textContent = best() ? best() + ' WPM' : '—';
    }
    function stats() {
      const typed = inp.value, spans = text.children; let ok = 0, bad = 0;
      for (let i = 0; i < typed.length && i < target.length; i++) { const good = typed[i] === target[i]; spans[i].className = good ? 'ok' : 'bad'; good ? ok++ : bad++; }
      for (let i = typed.length; i < Math.min(spans.length, typed.length + 400); i++) spans[i].className = '';
      if (spans[typed.length]) { spans[typed.length].className = 'cur'; const t = spans[typed.length].offsetTop; if (t > text.scrollTop + text.clientHeight - 40 || t < text.scrollTop) text.scrollTop = Math.max(0, t - 30); }
      const mins = Math.max((Date.now() - startAt) / 60000, 1 / 600);
      return { ok, bad, typed: typed.length, wpm: Math.max(0, Math.round(ok / 5 / mins)), acc: typed.length ? Math.round(ok / typed.length * 100) : 100 };
    }
    function finish() {
      clearInterval(timer); done = true; inp.disabled = true;
      const s = stats(), mins = total / 60, net = Math.round(s.ok / 5 / mins), gross = Math.round(s.typed / 5 / mins);
      $('#ty-left').textContent = 0; $('#ty-wpm').textContent = net;
      $('#ty-result').hidden = false;
      $('#ty-r-wpm').textContent = net; $('#ty-r-gross').textContent = gross; $('#ty-r-acc').textContent = s.acc + '%'; $('#ty-r-chars').textContent = s.ok;
      const level = net < 20 ? 'Beginner. Keep practising a little each day.' : net < 40 ? 'Average. Good base to build on.' : net < 60 ? 'Good. Faster than most people.' : net < 80 ? 'Very fast. Great for office work.' : 'Excellent. Professional level typing.';
      let msg = level;
      if (net > best()) { saveBest(net); msg += ' New personal best!'; $('#ty-best').textContent = net + ' WPM'; }
      $('#ty-level').textContent = msg;
    }
    inp.addEventListener('input', () => {
      if (done) return;
      if (!started) { started = true; startAt = Date.now(); timer = setInterval(() => { left = Math.max(0, total - Math.floor((Date.now() - startAt) / 1000)); $('#ty-left').textContent = left; if (left <= 0) finish(); else { const s = stats(); $('#ty-wpm').textContent = s.wpm; } }, 250); }
      const s = stats();
      $('#ty-wpm').textContent = s.wpm; $('#ty-acc').textContent = s.acc + '%'; $('#ty-err').textContent = s.bad;
      if (inp.value.length >= target.length) finish();
    });
    $('#ty-restart').onclick = prep; $('#ty-again').onclick = prep; $('#ty-time').onchange = prep;
    text.addEventListener('click', () => inp.focus());
    prep();
  }

  /* ============ EMI CALCULATOR ============ */
  if (tool === 'emi') {
    const g = id => parseFloat($('#' + id).value);
    function run() {
      const P = g('emp'), R = g('emr'), N0 = g('emn'), months = Math.round($('#emu').value === 'years' ? N0 * 12 : N0);
      const loc = $('#emloc').value;
      const out = $('#emout'), msg = $('#status');
      if (!(P > 0) || !(R >= 0) || !(months >= 1)) { out.hidden = true; say('Enter a loan amount, an interest rate and a tenure.', 'error'); return; }
      say('');
      const r = R / 1200, emi = r ? P * r * (1 + r) ** months / ((1 + r) ** months - 1) : P / months;
      const total = emi * months, interest = total - P;
      $('#em-emi').textContent = fmtNum(emi, loc, 2); $('#em-int').textContent = fmtNum(interest, loc, 0); $('#em-tot').textContent = fmtNum(total, loc, 0); $('#em-share').textContent = Math.round(interest / total * 100) + '%';
      $('#em-bar-p').style.width = (P / total * 100) + '%'; $('#em-bar-i').style.width = (interest / total * 100) + '%';
      const rows = []; let bal = P, yp = 0, yi = 0;
      for (let m = 1; m <= months; m++) {
        const i = bal * r, p = emi - i; bal = Math.max(0, bal - p); yp += p; yi += i;
        if (m % 12 === 0 || m === months) { rows.push(`<tr><td>${Math.ceil(m / 12)}</td><td>${fmtNum(yp, loc, 0)}</td><td>${fmtNum(yi, loc, 0)}</td><td>${fmtNum(bal < 1 ? 0 : bal, loc, 0)}</td></tr>`); yp = 0; yi = 0; }
      }
      $('#em-rows').innerHTML = rows.join('');
      out.hidden = false;
    }
    $$('#emp,#emr,#emn,#emu,#emloc').forEach(el => el.addEventListener('input', run));
    $('#emform').addEventListener('submit', e => { e.preventDefault(); run(); });
    run();
  }

  /* ============ AGE CALCULATOR ============ */
  if (tool === 'age') {
    const today = new Date(); const iso = new Date(today - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    $('#on').value = iso;
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const f = n => n.toLocaleString('en-US');
    $('#ageForm').addEventListener('submit', e => {
      e.preventDefault();
      const a = $('#born').value, b = $('#on').value, out = $('#ageout');
      if (!a || !b) { out.hidden = true; return say('Choose both dates.', 'error'); }
      const s = new Date(a + 'T00:00:00Z'), t = new Date(b + 'T00:00:00Z');
      if (s > t) { out.hidden = true; return say('The date of birth must be before the second date.', 'error'); }
      say('');
      const addMonths = k => { const y = s.getUTCFullYear(), m = s.getUTCMonth() + k; const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m, Math.min(s.getUTCDate(), last))); };
      let months = (t.getUTCFullYear() - s.getUTCFullYear()) * 12 + t.getUTCMonth() - s.getUTCMonth();
      if (addMonths(months) > t) months--;
      const days = Math.round((t - addMonths(months)) / 864e5);
      const total = Math.round((t - s) / 864e5);
      $('#ag-y').textContent = Math.floor(months / 12); $('#ag-m').textContent = months % 12; $('#ag-d').textContent = days;
      $('#ag-tm').textContent = f(months); $('#ag-tw').textContent = f(Math.floor(total / 7)); $('#ag-td').textContent = f(total); $('#ag-th').textContent = f(total * 24);
      $('#ag-dow').textContent = DAYS[s.getUTCDay()];
      let nb = new Date(Date.UTC(t.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
      if (nb < t) nb = new Date(Date.UTC(t.getUTCFullYear() + 1, s.getUTCMonth(), s.getUTCDate()));
      const until = Math.round((nb - t) / 864e5);
      $('#ag-next').textContent = until === 0 ? 'Today. Happy birthday!' : `${f(until)} day${until === 1 ? '' : 's'} (${DAYS[nb.getUTCDay()]})`;
      out.hidden = false;
    });
  }

  /* ============ PERCENTAGE CALCULATOR ============ */
  if (tool === 'pct') {
    const v = id => { const x = $('#' + id).value; return x === '' ? NaN : Number(x); };
    const n = x => fmtNum(x, 'en-US', 6);
    const wire = (formId, fn) => $('#' + formId).addEventListener('submit', e => {
      e.preventDefault(); const out = e.target.querySelector('.status');
      try { out.textContent = fn(); out.className = 'status ok'; } catch (err) { out.textContent = err.message; out.className = 'status error'; }
    });
    const need = (...x) => { if (x.some(Number.isNaN)) throw new Error('Fill in both numbers.'); };
    wire('p1', () => { const a = v('p1a'), b = v('p1b'); need(a, b); return `${n(a)}% of ${n(b)} = ${n(a * b / 100)}`; });
    wire('p2', () => { const a = v('p2a'), b = v('p2b'); need(a, b); if (b === 0) throw new Error('The second number cannot be zero.'); return `${n(a)} is ${n(a / b * 100)}% of ${n(b)}`; });
    wire('p3', () => { const a = v('p3a'), b = v('p3b'); need(a, b); if (a === 0) throw new Error('The starting number cannot be zero.'); const c = (b - a) / Math.abs(a) * 100; return `${c >= 0 ? 'Increase' : 'Decrease'} of ${n(Math.abs(c))}% (from ${n(a)} to ${n(b)})`; });
    wire('p4', () => { const a = v('p4a'), b = v('p4b'), m = $('#p4m').value; need(a, b); const r = m === 'inc' ? a * (1 + b / 100) : a * (1 - b / 100); return `${n(a)} ${m === 'inc' ? 'increased' : 'decreased'} by ${n(b)}% = ${n(r)} (change of ${n(Math.abs(r - a))})`; });
    wire('p5', () => { const a = v('p5a'), b = v('p5b'); need(a, b); if (b === 0) throw new Error('The percentage cannot be zero.'); return `If ${n(a)} is ${n(b)}% of a number, the number is ${n(a / b * 100)}`; });
  }

  /* ============ DISCOUNT CALCULATOR ============ */
  if (tool === 'disc') {
    const g = id => { const x = $('#' + id).value; return x === '' ? 0 : Number(x); };
    $('#discForm').addEventListener('submit', e => {
      e.preventDefault(); const out = $('#discout');
      const price = g('dp'), d1 = g('dd'), d2 = g('dd2'), tax = g('dt'), loc = $('#dloc').value;
      if (!(price > 0) || d1 < 0 || d1 > 100 || d2 < 0 || d2 > 100 || tax < 0) { out.hidden = true; return say('Enter a price above 0, discounts from 0 to 100 and a tax of 0 or more.', 'error'); }
      say('');
      const afterD = price * (1 - d1 / 100) * (1 - d2 / 100), withTax = afterD * (1 + tax / 100);
      const saved = price - afterD, eff = saved / price * 100;
      $('#dc-pay').textContent = fmtNum(withTax, loc, 2); $('#dc-save').textContent = fmtNum(saved, loc, 2); $('#dc-eff').textContent = fmtNum(eff, 'en-US', 2) + '%'; $('#dc-tax').textContent = fmtNum(withTax - afterD, loc, 2);
      $('#dc-line').textContent = `${fmtNum(price, loc, 2)} − ${fmtNum(saved, loc, 2)} discount${tax ? ` + ${fmtNum(withTax - afterD, loc, 2)} tax` : ''} = ${fmtNum(withTax, loc, 2)}`;
      out.hidden = false;
    });
  }

  /* ============ UNIT CONVERTER ============ */
  if (tool === 'unit') {
    const UNITS = {
      Length: { Metre: 1, Kilometre: 1000, Centimetre: .01, Millimetre: .001, Mile: 1609.344, Yard: .9144, Foot: .3048, Inch: .0254, 'Nautical mile': 1852 },
      Weight: { Kilogram: 1, Gram: .001, Milligram: 1e-6, Tonne: 1000, Pound: .45359237, Ounce: .028349523125, Stone: 6.35029318 },
      Area: { 'Square metre': 1, 'Square kilometre': 1e6, 'Square foot': .09290304, 'Square yard': .83612736, 'Square inch': 6.4516e-4, Acre: 4046.8564224, Hectare: 1e4, 'Square mile': 2589988.110336 },
      Volume: { Litre: 1, Millilitre: .001, 'Cubic metre': 1000, 'US gallon': 3.785411784, 'UK gallon': 4.54609, 'US cup': .2365882365, 'Fluid ounce (US)': .0295735295625, 'Cubic foot': 28.316846592 },
      Speed: { 'Metres per second': 1, 'Kilometres per hour': 1 / 3.6, 'Miles per hour': .44704, Knot: .514444444, 'Feet per second': .3048 },
      Time: { Second: 1, Minute: 60, Hour: 3600, Day: 86400, Week: 604800, 'Year (365 days)': 31536000 },
      'File size': { Byte: 1, 'KB (1024)': 1024, 'MB (1024²)': 1048576, 'GB (1024³)': 1073741824, 'TB (1024⁴)': 1099511627776 },
      Temperature: { Celsius: 0, Fahrenheit: 0, Kelvin: 0 }
    };
    const kind = $('#ukind'), from = $('#ufrom'), to = $('#uto'), val = $('#uval'), out = $('#status');
    Object.keys(UNITS).forEach(k => kind.add(new Option(k)));
    const fill = () => { [from, to].forEach((s, i) => { s.length = 0; Object.keys(UNITS[kind.value]).forEach(u => s.add(new Option(u))); s.selectedIndex = i; }); };
    const conv = () => {
      const v = val.value === '' ? NaN : Number(val.value);
      if (Number.isNaN(v)) { $('#uresult').textContent = ''; return; }
      let r;
      if (kind.value === 'Temperature') {
        const c = from.value === 'Celsius' ? v : from.value === 'Fahrenheit' ? (v - 32) * 5 / 9 : v - 273.15;
        r = to.value === 'Celsius' ? c : to.value === 'Fahrenheit' ? c * 9 / 5 + 32 : c + 273.15;
      } else r = v * UNITS[kind.value][from.value] / UNITS[kind.value][to.value];
      $('#uresult').textContent = `${fmtNum(v, 'en-US', 8)} ${from.value} = ${fmtNum(r, 'en-US', 8)} ${to.value}`;
    };
    kind.onchange = () => { fill(); conv(); };
    $$('#uval,#ufrom,#uto').forEach(el => el.addEventListener('input', conv));
    $('#uswap').onclick = () => { const a = from.selectedIndex; from.selectedIndex = to.selectedIndex; to.selectedIndex = a; conv(); };
    fill(); val.value = 1; conv();
  }
})();
