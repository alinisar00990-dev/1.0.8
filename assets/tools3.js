/* PDF and HEIC tools. Files are processed in the browser and are not uploaded. */
(() => {
  const T = window.TMD;
  if (!T) return;
  const { $, $$, say, progress, offer, hide, toBlob, dropzone, loadScript, toCanvas, base, kb } = T;
  const tool = document.body.dataset.tool;
  const PDFJS = '6.2.108', PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', ZIP = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
  const pad = (n, w = 3) => String(n).padStart(w, '0');
  const isPdf = f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name);
  const nextFrame = () => new Promise(r => setTimeout(r, 0));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const hexRgb = h => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h) || [0, '00', '00', '00']; return [1, 2, 3].map(i => parseInt(m[i], 16) / 255); };
  const zipBlob = async items => {
    await loadScript(ZIP);
    const z = new JSZip(); items.forEach(i => z.file(i.name, i.blob));
    return z.generateAsync({ type: 'blob', compression: 'STORE' });
  };
  function parseRange(s, n) {
    s = (s || '').trim();
    if (!s) return Array.from({ length: n }, (_, i) => i + 1);
    const set = new Set();
    for (const part of s.split(/[,\s;]+/).filter(Boolean)) {
      const m = /^(\d+)(?:[-–](\d+))?$/.exec(part);
      if (!m) throw new Error('Write pages like 1-3, 5 (numbers, commas and dashes only).');
      let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
      if (a < 1 || b > n) throw new Error(`This PDF has ${n} page${n === 1 ? '' : 's'}. Choose pages from 1 to ${n}.`);
      for (let i = a; i <= b; i++) set.add(i);
    }
    return [...set].sort((x, y) => x - y);
  }
  const pdfDropzone = onFile => dropzone(files => {
    const f = files.find(isPdf);
    if (!f) return say('Please choose a PDF file.', 'error');
    onFile(f);
  });
  const loadPdfLib = () => loadScript(PDFLIB);
  const friendly = e => {
    const m = e && e.message;
    if (m === 'offline') return 'A helper library could not be downloaded. Check your internet connection and try again.';
    if (e && e.pw) return e.pw === 'wrong' ? 'That password is not correct. Try again.' : 'This PDF is password protected. Enter the password and press the button again.';
    return null;
  };

  /* ---------- pdf.js (render and read PDFs) ---------- */
  let pdfjsP = null;
  const loadPdfjs = () => pdfjsP || (pdfjsP = (async () => {
    const root = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS}/legacy/build/`;
    let lib, code;
    try { lib = await import(root + 'pdf.min.mjs'); code = await (await fetch(root + 'pdf.worker.min.mjs')).text(); }
    catch { throw new Error('offline'); }
    lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    return lib;
  })().catch(e => { pdfjsP = null; throw e; }));
  async function openPdf(file, password) {
    const lib = await loadPdfjs();
    const data = new Uint8Array(await file.arrayBuffer());
    try { return await lib.getDocument({ data, password: password || undefined, isEvalSupported: false }).promise; }
    catch (e) { if (e && e.name === 'PasswordException') { const err = new Error('password'); err.pw = e.code === 2 ? 'wrong' : 'need'; throw err; } throw e; }
  }
  async function renderPage(pdf, num, scale) {
    const page = await pdf.getPage(num);
    let s = scale; const v0 = page.getViewport({ scale });
    if (v0.width * v0.height > 16e6) s = scale * Math.sqrt(16e6 / (v0.width * v0.height));
    const vp = page.getViewport({ scale: s });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, canvas: c, viewport: vp }).promise;
    if (page.cleanup) page.cleanup();
    return c;
  }
  const askPassword = () => { const f = $('#passField'); if (f) { f.hidden = false; const i = $('#pass'); if (i) i.focus(); } };

  /* ============ PDF TO JPG ============ */
  if (tool === 'pdf2jpg') {
    let file = null, thumbs = [];
    const grid = $('#thumbs');
    const clear = () => { thumbs.forEach(u => URL.revokeObjectURL(u)); thumbs = []; grid.textContent = ''; hide('save'); };
    pdfDropzone(f => { file = f; clear(); $('#run').disabled = false; say(`${f.name} · ${kb(f.size)}. Choose the options and press Convert.`, 'ok'); });
    $('#fmt').addEventListener('change', () => { const png = $('#fmt').value === 'png'; $('#qField').hidden = png; $('#run').textContent = png ? 'Convert to PNG' : 'Convert to JPG'; });
    $('#q').addEventListener('input', () => { $('#q-v').textContent = $('#q').value + '%'; });
    $('#run').onclick = async () => {
      if (!file) return;
      const run = $('#run'); run.disabled = true; clear();
      try {
        say('Opening the PDF…'); progress(-1);
        const pdf = await openPdf(file, $('#pass').value);
        const pages = parseRange($('#pages').value, pdf.numPages);
        const png = $('#fmt').value === 'png', type = png ? 'image/png' : 'image/jpeg', ext = png ? 'png' : 'jpg', q = +$('#q').value / 100, scale = +$('#dpi').value / 72;
        const out = [];
        for (let i = 0; i < pages.length; i++) {
          const n = pages[i];
          say(`Converting page ${n} (${i + 1} of ${pages.length})…`); progress(Math.round(i / pages.length * 100));
          const c = await renderPage(pdf, n, scale);
          const blob = await toBlob(c, type, q);
          const name = `${base(file.name)}-page-${pad(n, String(pdf.numPages).length < 2 ? 2 : String(pdf.numPages).length)}.${ext}`;
          out.push({ name, blob });
          const u = URL.createObjectURL(blob); thumbs.push(u);
          const fig = document.createElement('figure'); fig.className = 'thumb';
          const im = document.createElement('img'); im.src = u; im.alt = `Page ${n}`;
          const a = document.createElement('a'); a.href = u; a.download = name; a.textContent = `Page ${n} · ${kb(blob.size)}`;
          fig.append(im, a); grid.append(fig);
          c.width = c.height = 1;
          await nextFrame();
        }
        if (out.length === 1) offer('save', out[0].blob, out[0].name);
        else { say('Making the ZIP file…'); offer('save', await zipBlob(out), `${base(file.name)}-${ext}-images.zip`); }
        say(`Done. ${out.length} image${out.length === 1 ? '' : 's'} ready.`, 'ok');
      } catch (e) {
        if (e && e.pw) askPassword();
        say(friendly(e) || (/^(Write pages|This PDF has)/.test(e && e.message || '') ? e.message : 'This PDF could not be read. It may be damaged.'), 'error');
      }
      progress(null); run.disabled = false;
    };
  }

  /* ---------- helpers for pdf-lib drawing on rotated pages ---------- */
  function pageGeom(page) {
    const box = page.getCropBox ? page.getCropBox() : page.getMediaBox();
    const R = ((page.getRotation().angle % 360) + 360) % 360;
    const W = box.width, H = box.height;
    return { box, R, W, H, vw: R % 180 ? H : W, vh: R % 180 ? W : H };
  }
  // visual point (origin bottom-left of the displayed page) to raw page coordinates
  function toRaw(g, vx, vy, theta) {
    let x, y;
    if (g.R === 0) { x = vx; y = vy; } else if (g.R === 90) { x = g.W - vy; y = vx; } else if (g.R === 180) { x = g.W - vx; y = g.H - vy; } else { x = vy; y = g.H - vx; }
    return { x: x + g.box.x, y: y + g.box.y, rot: ((theta + g.R) % 360 + 360) % 360 };
  }
  const pdfLibError = e => /encrypt/i.test(e && e.message || '') ? 'This PDF is password protected. Remove the password first, then try again.' : 'This PDF could not be read. It may be damaged.';

  /* ============ PDF PAGE NUMBERS ============ */
  if (tool === 'pagenum') {
    let file = null;
    pdfDropzone(f => { file = f; hide('save'); $('#run').disabled = false; say(`${f.name} · ${kb(f.size)}. Choose where the numbers go and press Add page numbers.`, 'ok'); });
    $('#run').onclick = async () => {
      if (!file) return;
      const run = $('#run'); run.disabled = true; hide('save');
      try {
        say('Adding page numbers…'); progress(-1);
        await loadPdfLib(); const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
        let doc; try { doc = await PDFDocument.load(await file.arrayBuffer()); } catch (e) { throw new Error(pdfLibError(e)); }
        const font = await doc.embedFont({ helv: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, times: StandardFonts.TimesRoman, courier: StandardFonts.Courier }[$('#pnfont').value]);
        const pages = doc.getPages(), n = pages.length;
        const from = clamp(parseInt($('#pnfrom').value, 10) || 1, 1, n), to = clamp(parseInt($('#pnto').value, 10) || n, from, n);
        const start = Number.isFinite(parseInt($('#pnstart').value, 10)) ? parseInt($('#pnstart').value, 10) : 1;
        const total = start + (to - from), size = clamp(parseFloat($('#pnsize').value) || 12, 6, 48), margin = clamp(parseFloat($('#pnmargin').value) || 10, 2, 60) * 72 / 25.4;
        const [r, g, b] = hexRgb($('#pncolor').value), fmt = $('#pnfmt').value, pos = $('#pnpos').value;
        for (let i = from - 1; i < to; i++) {
          const num = start + (i - (from - 1));
          const text = { n: `${num}`, page: `Page ${num}`, of: `Page ${num} of ${total}`, slash: `${num} / ${total}`, dash: `- ${num} -` }[fmt];
          const page = pages[i], geo = pageGeom(page), tw = font.widthOfTextAtSize(text, size);
          let side = pos.slice(-1), vert = pos[0];
          if (pos === 'bo' || pos === 'to') { vert = pos[0]; side = num % 2 ? 'r' : 'l'; }
          const vx = side === 'c' ? (geo.vw - tw) / 2 : side === 'l' ? margin : geo.vw - margin - tw;
          const vy = vert === 'b' ? margin : geo.vh - margin - size * .72;
          const p = toRaw(geo, vx, vy, 0);
          page.drawText(text, { x: p.x, y: p.y, size, font, color: rgb(r, g, b), rotate: degrees(p.rot) });
        }
        const bytes = await doc.save();
        offer('save', new Blob([bytes], { type: 'application/pdf' }), `${base(file.name)}-numbered.pdf`);
        say(`Done. Numbers added to ${to - from + 1} page${to - from ? 's' : ''}, from ${start} to ${total}.`, 'ok');
      } catch (e) { say(friendly(e) || e.message, 'error'); }
      progress(null); run.disabled = false;
    };
  }

  /* ============ PDF WATERMARK ============ */
  if (tool === 'pdfmark') {
    let file = null, logo = null;
    const syncMode = () => { const t = $('#pwmode').value === 'text'; $$('.pw-text').forEach(e => e.hidden = !t); $$('.pw-logo').forEach(e => e.hidden = t); };
    $('#pwmode').addEventListener('input', syncMode); syncMode();
    ['pwsize', 'pwop', 'pwrot'].forEach(id => $('#' + id).addEventListener('input', () => { $('#' + id + '-v').textContent = $('#' + id).value + (id === 'pwrot' ? '°' : '%'); }));
    $('#pwlogo').addEventListener('change', async e => {
      const f = e.target.files[0]; logo = null; if (!f) return;
      try { const c = await toCanvas(f, 1200); logo = { blob: await toBlob(c, 'image/png'), w: c.width, h: c.height }; } catch { say('The logo image could not be opened.', 'error'); }
    });
    pdfDropzone(f => { file = f; hide('save'); $('#run').disabled = false; say(`${f.name} · ${kb(f.size)}. Set up the watermark and press Add watermark.`, 'ok'); });
    const textPng = async (text, color) => {
      const c = document.createElement('canvas'), x = c.getContext('2d'), fs = 200, font = `700 ${fs}px Arial, "Noto Sans", "Noto Sans Devanagari", sans-serif`;
      x.font = font; const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = fs * 1.5;
      x.font = font; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 20, c.height / 2);
      return { blob: await toBlob(c, 'image/png'), w: c.width, h: c.height };
    };
    $('#run').onclick = async () => {
      if (!file) return;
      const run = $('#run'); run.disabled = true; hide('save');
      try {
        say('Adding the watermark…'); progress(-1);
        await loadPdfLib(); const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
        let doc; try { doc = await PDFDocument.load(await file.arrayBuffer()); } catch (e) { throw new Error(pdfLibError(e)); }
        const pages = doc.getPages(), list = parseRange($('#pwpages').value, pages.length);
        const isText = $('#pwmode').value === 'text', text = $('#pwtext').value.trim();
        if (isText && !text) throw new Error('Type the watermark text first.');
        if (!isText && !logo) throw new Error('Choose a logo or image first.');
        const op = +$('#pwop').value / 100, pct = +$('#pwsize').value / 100, theta = +$('#pwrot').value, pos = $('#pwpos').value, color = $('#pwcolor').value;
        let img = null, font = null, kind;
        if (isText && /^[\u0020-\u007E\u00A0-\u00FF]+$/.test(text)) { kind = 'vector'; font = await doc.embedFont({ helv: StandardFonts.HelveticaBold, times: StandardFonts.TimesRomanBold, courier: StandardFonts.CourierBold }[$('#pwfont').value]); }
        else { const src = isText ? await textPng(text, color) : logo; img = { emb: await doc.embedPng(await src.blob.arrayBuffer()), w: src.w, h: src.h }; kind = 'image'; }
        const [r, g, b] = hexRgb(color), cos = Math.cos(theta * Math.PI / 180), sin = Math.sin(theta * Math.PI / 180);
        for (const num of list) {
          const page = pages[num - 1], geo = pageGeom(page);
          let w, h, fs = 0;
          if (kind === 'vector') { const w1 = font.widthOfTextAtSize(text, 1); fs = Math.min(geo.vw * pct / w1, 500); w = w1 * fs; h = fs * .8; }
          else { w = geo.vw * pct; h = w * img.h / img.w; }
          const ew = Math.abs(w * cos) + Math.abs(h * sin), eh = Math.abs(w * sin) + Math.abs(h * cos);
          const draw = (cx, cy) => {
            const bx = kind === 'vector' ? -w / 2 : -w / 2, by = kind === 'vector' ? -fs * .3 : -h / 2;
            const ox = cx + bx * cos - by * sin, oy = cy + bx * sin + by * cos, p = toRaw(geo, ox, oy, theta);
            if (kind === 'vector') page.drawText(text, { x: p.x, y: p.y, size: fs, font, color: rgb(r, g, b), opacity: op, rotate: degrees(p.rot) });
            else page.drawImage(img.emb, { x: p.x, y: p.y, width: w, height: h, opacity: op, rotate: degrees(p.rot) });
          };
          if (pos === 'tile') {
            const gx = ew * 1.5, gy = eh * 2.6;
            for (let row = 0, y = gy / 2; y < geo.vh + gy; row++, y += gy) for (let x = (row % 2 ? gx / 2 : 0); x < geo.vw + gx; x += gx) draw(x, y);
          } else {
            const m = Math.min(geo.vw, geo.vh) * .05;
            const cx = pos.includes('l') ? m + ew / 2 : pos.includes('r') ? geo.vw - m - ew / 2 : geo.vw / 2;
            const cy = pos.includes('t') ? geo.vh - m - eh / 2 : pos.includes('b') ? m + eh / 2 : geo.vh / 2;
            draw(cx, cy);
          }
        }
        const bytes = await doc.save();
        offer('save', new Blob([bytes], { type: 'application/pdf' }), `${base(file.name)}-watermarked.pdf`);
        say(`Done. Watermark added to ${list.length} page${list.length === 1 ? '' : 's'}.`, 'ok');
      } catch (e) { say(friendly(e) || e.message, 'error'); }
      progress(null); run.disabled = false;
    };
  }

  /* ============ HEIC TO JPG ============ */
  if (tool === 'heic') {
    let files = [], thumbs = [];
    const grid = $('#thumbs');
    const isHeic = f => /hei[cf]/i.test(f.type) || /\.(heic|heif|hif)$/i.test(f.name);
    const clear = () => { thumbs.forEach(u => URL.revokeObjectURL(u)); thumbs = []; grid.textContent = ''; hide('save'); };
    const list = () => { const ul = $('#files'); ul.textContent = ''; files.forEach(f => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = `${f.name} · ${kb(f.size)}`; li.append(s); ul.append(li); }); $('#run').disabled = !files.length; };
    dropzone(add => {
      const ok = add.filter(f => isHeic(f) || f.type.startsWith('image/'));
      if (!ok.length) return say('Please choose HEIC or HEIF photos.', 'error');
      files = files.concat(ok); clear(); list(); say(`${files.length} photo${files.length === 1 ? '' : 's'} ready. Press Convert.`, 'ok');
    });
    $('#hq').addEventListener('input', () => { $('#hq-v').textContent = $('#hq').value + '%'; });
    $('#fmt').addEventListener('change', () => { $('#qField').hidden = $('#fmt').value === 'image/png'; });
    $('#clearfiles').onclick = () => { files = []; clear(); list(); say(''); };
    async function toImage(f, type, q) {
      // Safari and some phones can open HEIC natively
      try { const c = await toCanvas(f); return await toBlob(c, type, q); } catch { /* use the converter */ }
      await loadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
      const out = await heic2any({ blob: f, toType: type, quality: q });
      return Array.isArray(out) ? out[0] : out;
    }
    $('#run').onclick = async () => {
      if (!files.length) return;
      const run = $('#run'); run.disabled = true; clear();
      const type = $('#fmt').value, ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg', q = +$('#hq').value / 100;
      const out = []; let failed = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        say(`Converting ${f.name} (${i + 1} of ${files.length})…${i === 0 ? ' The first photo can take a moment while the converter loads.' : ''}`); progress(files.length > 1 ? Math.round(i / files.length * 100) : -1);
        try {
          const blob = await toImage(f, type, q), name = `${base(f.name)}.${ext}`;
          out.push({ name: out.some(o => o.name === name) ? `${base(f.name)}-${i + 1}.${ext}` : name, blob });
          const u = URL.createObjectURL(blob); thumbs.push(u);
          const fig = document.createElement('figure'); fig.className = 'thumb';
          const im = document.createElement('img'); im.src = u; im.alt = f.name;
          const a = document.createElement('a'); a.href = u; a.download = out[out.length - 1].name; a.textContent = `${out[out.length - 1].name} · ${kb(blob.size)}`;
          fig.append(im, a); grid.append(fig);
        } catch (e) { failed++; if (e && e.message === 'offline') { say(friendly(e), 'error'); progress(null); run.disabled = false; return; } }
        await nextFrame();
      }
      if (out.length === 1) offer('save', out[0].blob, out[0].name);
      else if (out.length) { say('Making the ZIP file…'); offer('save', await zipBlob(out), `heic-to-${ext}.zip`); }
      say(out.length ? `Done. ${out.length} photo${out.length === 1 ? '' : 's'} converted${failed ? `, ${failed} could not be converted` : ''}.` : 'None of the files could be converted. Check that they are HEIC photos.', out.length ? 'ok' : 'error');
      progress(null); run.disabled = false;
    };
  }

  /* ---------- shared list and results for batch image tools ---------- */
  function batchUi(onAdd) {
    let files = [], thumbs = [];
    const grid = $('#thumbs');
    const clear = () => { thumbs.forEach(u => URL.revokeObjectURL(u)); thumbs = []; grid.textContent = ''; hide('save'); };
    const list = () => { const ul = $('#files'); ul.textContent = ''; files.forEach(f => { const li = document.createElement('li'), sp = document.createElement('span'); sp.textContent = `${f.name} · ${kb(f.size)}`; li.append(sp); ul.append(li); }); $('#run').disabled = !files.length; };
    dropzone(add => {
      const ok = add.filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
      if (!ok.length) return say('Please choose image files (JPG, PNG or WebP).', 'error');
      files = files.concat(ok); clear(); list(); say(`${files.length} image${files.length === 1 ? '' : 's'} ready. Press the button to start.`, 'ok'); if (onAdd) onAdd(files);
    });
    $('#clearfiles').onclick = () => { files = []; clear(); list(); say(''); };
    const addResult = (blob, name, caption) => {
      const u = URL.createObjectURL(blob); thumbs.push(u);
      const fig = document.createElement('figure'); fig.className = 'thumb';
      const im = document.createElement('img'); im.src = u; im.alt = name;
      const a = document.createElement('a'); a.href = u; a.download = name; a.textContent = caption || `${name} · ${kb(blob.size)}`;
      fig.append(im, a); grid.append(fig);
    };
    const finish = async (out, ext, label) => {
      if (out.length === 1) offer('save', out[0].blob, out[0].name);
      else if (out.length) { say('Making the ZIP file…'); offer('save', await zipBlob(out), `${label}.zip`); }
    };
    return { get files() { return files; }, clear, addResult, finish };
  }
  const flatten = (src, color) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.fillStyle = color || '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0); return c; };
  const canSave = type => document.createElement('canvas').toDataURL(type).startsWith('data:' + type);
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  /* ============ COMPRESS IMAGE TO A TARGET SIZE ============ */
  if (tool === 'sizecomp') {
    const ui = batchUi();
    if (!canSave('image/webp')) { const o = $('#tfmt').querySelector('option[value="image/webp"]'); if (o) o.remove(); }
    const limitBytes = () => { const v = parseFloat($('#tkb').value); return v > 0 ? v * ($('#tunit').value === 'mb' ? 1e6 : 1e3) : 0; };
    // find the best quality (and, if needed, the smallest shrink) that fits under the limit
    async function fit(src, type, limit) {
      let scale = 1, c = src, last = null;
      for (let step = 0; step < 12; step++) {
        if (step) { const w = Math.max(40, Math.round(src.width * scale)), h = Math.max(1, Math.round(src.height * scale)); c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); }
        const top = await toBlob(c, type, .92);
        if (top.size <= limit) return { blob: top, q: .92, w: c.width, h: c.height, ok: true };
        const low = await toBlob(c, type, .1); last = { blob: low, q: .1, w: c.width, h: c.height, ok: false };
        if (low.size <= limit) {
          let a = .1, b = .92, best = low, bq = .1;
          for (let i = 0; i < 7; i++) { const m = (a + b) / 2, bl = await toBlob(c, type, m); if (bl.size <= limit) { best = bl; bq = m; a = m; } else b = m; }
          return { blob: best, q: bq, w: c.width, h: c.height, ok: true };
        }
        if (c.width <= 40) break;
        scale *= Math.max(.35, Math.min(.9, Math.sqrt(limit / low.size) * .97));
      }
      return last;
    }
    $('#run').onclick = async () => {
      const files = ui.files; if (!files.length) return;
      const limit = limitBytes(); if (!limit) return say('Type the target size, for example 50.', 'error');
      const run = $('#run'); run.disabled = true; ui.clear();
      const type = $('#tfmt').value, ext = EXT[type], safe = limit * .985, out = []; let over = 0;
      const label = ($('#tunit').value === 'mb' ? $('#tkb').value + 'mb' : $('#tkb').value + 'kb');
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        say(`Compressing ${f.name} (${i + 1} of ${files.length})…`); progress(files.length > 1 ? Math.round(i / files.length * 100) : -1);
        try {
          let blob, name, caption;
          if (f.size <= safe && f.type === type) { blob = f; name = `${base(f.name)}-under-${label}.${ext}`; caption = `${name} · ${kb(f.size)} (already small enough)`; }
          else {
            let src = await toCanvas(f); if (type === 'image/jpeg') src = flatten(src);
            const r = await fit(src, type, safe);
            if (!r.ok) over++;
            blob = r.blob; name = `${base(f.name)}-under-${label}.${ext}`;
            caption = `${kb(f.size)} → ${kb(blob.size)} · ${r.w} × ${r.h} px${r.ok ? '' : ' (still above target)'}`;
          }
          out.push({ name, blob }); ui.addResult(blob, name, caption);
        } catch { ui.addResult(new Blob([]), f.name, `${f.name} could not be read`); }
        await nextFrame();
      }
      await ui.finish(out.filter(o => o.blob.size), ext, `images-under-${label}`);
      say(out.length ? (over ? `Done, but ${over} image${over === 1 ? ' is' : 's are'} still above the target. Try a bigger target.` : `Done. ${out.length} image${out.length === 1 ? '' : 's'} under ${$('#tkb').value} ${$('#tunit').value.toUpperCase()}.`) : 'None of the images could be read.', out.length && !over ? 'ok' : 'error');
      progress(null); run.disabled = false;
    };
  }

  /* ============ IMAGE FORMAT CONVERTER (JPG, PNG, WebP) ============ */
  if (tool === 'imgconv') {
    const to = document.body.dataset.to || 'image/jpeg', ext = EXT[to], ui = batchUi();
    if ($('#cq')) $('#cq').addEventListener('input', () => { $('#cq-v').textContent = $('#cq').value + '%'; });
    $('#run').onclick = async () => {
      const files = ui.files; if (!files.length) return;
      if (!canSave(to)) return say(`Your browser cannot save ${ext.toUpperCase()} files. Try Chrome, Edge or Firefox.`, 'error');
      const run = $('#run'); run.disabled = true; ui.clear();
      const q = $('#cq') ? +$('#cq').value / 100 : .92, bg = $('#cbg') ? $('#cbg').value : '#ffffff', out = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        say(`Converting ${f.name} (${i + 1} of ${files.length})…`); progress(files.length > 1 ? Math.round(i / files.length * 100) : -1);
        try {
          let c = await toCanvas(f); if (to === 'image/jpeg') c = flatten(c, bg);
          const blob = await toBlob(c, to, q); let name = `${base(f.name)}.${ext}`;
          if (out.some(o => o.name === name)) name = `${base(f.name)}-${i + 1}.${ext}`;
          out.push({ name, blob }); ui.addResult(blob, name, `${name} · ${kb(f.size)} → ${kb(blob.size)}`);
        } catch { ui.addResult(new Blob([]), f.name, `${f.name} could not be read`); }
        await nextFrame();
      }
      await ui.finish(out.filter(o => o.blob.size), ext, `converted-to-${ext}`);
      say(out.length ? `Done. ${out.length} image${out.length === 1 ? '' : 's'} converted to ${ext.toUpperCase()}.` : 'None of the images could be converted.', out.length ? 'ok' : 'error');
      progress(null); run.disabled = false;
    };
  }

  /* ============ PDF TO WORD ============ */
  if (tool === 'pdf2word') {
    let file = null;
    pdfDropzone(f => { file = f; hide('save'); $('#run').disabled = false; $('#summary').textContent = ''; say(`${f.name} · ${kb(f.size)}. Choose a mode and press Convert to Word.`, 'ok'); });
    const syncMode = () => { $('#langField').hidden = $('#mode').value === 'text' || $('#mode').value === 'images'; };
    $('#mode').addEventListener('change', syncMode); syncMode();
    const xe = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const runXml = r => {
      const pr = (r.font ? `<w:rFonts w:ascii="${r.font}" w:hAnsi="${r.font}" w:cs="${r.font}"/>` : '') + (r.bold ? '<w:b/>' : '') + (r.italic ? '<w:i/>' : '') + (r.sz ? `<w:sz w:val="${r.sz}"/><w:szCs w:val="${r.sz}"/>` : '');
      const body = r.text.split('\t').map(t => t ? `<w:t xml:space="preserve">${xe(t)}</w:t>` : '').join('<w:tab/>');
      return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${body}</w:r>`;
    };
    const paraXml = p => {
      const ppr = (p.style ? `<w:pStyle w:val="${p.style}"/>` : '') + (p.pageBreak ? '<w:pageBreakBefore/>' : '') + (p.tabs && p.tabs.length ? '<w:tabs>' + p.tabs.map(v => `<w:tab w:val="left" w:pos="${v}"/>`).join('') + '</w:tabs>' : '') +
        `<w:spacing w:before="${p.before || 0}" w:after="${p.after == null ? 120 : p.after}"${p.exact ? ' w:line="240" w:lineRule="auto"' : ''}/>` +
        (p.left || p.hanging ? `<w:ind w:left="${p.left || 0}"${p.hanging ? ` w:hanging="${p.hanging}"` : ''}/>` : '') + (p.align ? `<w:jc w:val="${p.align}"/>` : '');
      return `<w:p><w:pPr>${ppr}</w:pPr>${(p.runs || []).map(runXml).join('')}${p.raw || ''}</w:p>`;
    };
    const imgXml = (rid, id, cx, cy, name) => `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${name}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    async function buildDocx(paras, sect, images) {
      await loadScript(ZIP);
      const z = new JSZip(), NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
      z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
      z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      const rels = images.map((im, i) => `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${im.name}"/>`).join('');
      z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels}</Relationships>`);
      images.forEach(im => z.file('word/media/' + im.name, im.blob));
      const hd = (id, name, sz, before) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${before}" w:after="120"/><w:outlineLvl w:val="${id.slice(-1) - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr></w:style>`;
      z.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${hd('Heading1', 'heading 1', 36, 240)}${hd('Heading2', 'heading 2', 30, 200)}${hd('Heading3', 'heading 3', 26, 160)}</w:styles>`);
      z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${paras.map(p => p.xml || paraXml(p)).join('')}<w:sectPr><w:pgSz w:w="${sect.w}" w:h="${sect.h}"/><w:pgMar w:top="${sect.top}" w:right="${sect.side}" w:bottom="${sect.bottom}" w:left="${sect.side}" w:header="${sect.hdr}" w:footer="${sect.hdr}" w:gutter="0"/></w:sectPr></w:body></w:document>`);
      return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
    }
    const FONTMAP = f => /mono|courier/i.test(f || '') ? 'Courier New' : /serif/i.test(f || '') && !/sans/i.test(f || '') ? 'Times New Roman' : 'Arial';
    // read the text of one page as styled lines
    async function readLines(page) {
      try { await page.getOperatorList(); } catch { /* fonts still usually load */ }
      const tc = await page.getTextContent(), view = page.view, items = [];
      for (const it of tc.items) {
        if (typeof it.str !== 'string' || !it.str.length) continue;
        const t = it.transform, fs = Math.hypot(t[2], t[3]) || it.height || 10;
        if (Math.abs(t[1]) > .5 * Math.abs(t[0]) + .01 && Math.abs(t[0]) < .01) continue; // skip sideways text
        let bold = false, italic = false, fname = '';
        try { const f = page.commonObjs.get(it.fontName); fname = f && f.name || ''; bold = !!(f && f.bold) || /bold|black|heavy|semibold/i.test(fname); italic = !!(f && f.italic) || /italic|oblique/i.test(fname); } catch { /* font not ready */ }
        const st = tc.styles && tc.styles[it.fontName];
        const ws = !it.str.trim();
        items.push({ s: ws ? (it.width > 3.2 * fs ? '\t' : ' ') : it.str, x: t[4] - view[0], y: t[5] - view[1], fs, w: it.width, bold: ws ? false : bold, italic: ws ? false : italic, fam: FONTMAP(st && st.fontFamily || fname) });
      }
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const lines = [];
      for (const it of items) {
        const l = lines[lines.length - 1];
        if (l && Math.abs(l.y - it.y) <= .45 * Math.max(l.fs, it.fs)) { l.items.push(it); l.fs = Math.max(l.fs, it.fs); } else lines.push({ y: it.y, fs: it.fs, items: [it] });
      }
      return lines.map(l => {
        l.items.sort((a, b) => a.x - b.x);
        const runs = [], tabX = []; let prev = null, pend = false;
        for (const it of l.items) {
          let text = it.s;
          if (it.s === '\t') pend = true; else if (pend && it.s.trim()) { tabX.push(it.x); pend = false; }
          if (prev) {
            const gap = it.x - (prev.x + prev.w);
            if (gap > 3.2 * l.fs) { text = '\t' + text; if (it.s.trim()) tabX.push(it.x); } else if (gap > .15 * l.fs && !/\s$/.test(prev.s) && !/^\s/.test(it.s)) text = ' ' + text;
          }
          const last = runs[runs.length - 1];
          if (last && last.bold === it.bold && last.italic === it.italic && Math.abs(last.fs - it.fs) < .6 && last.font === it.fam) last.text += text;
          else runs.push({ text, bold: it.bold, italic: it.italic, fs: it.fs, font: it.fam });
          prev = it;
        }
        if (runs.length) { runs[0].text = runs[0].text.replace(/^\s+/, ''); runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, ''); }
        const first = l.items.find(i => i.s.trim()) || l.items[0], lastIt = [...l.items].reverse().find(i => i.s.trim()) || l.items[l.items.length - 1];
        const chars = runs.reduce((n, r) => n + r.text.length, 0);
        const size = runs.reduce((a, r) => a + r.fs * r.text.length, 0) / Math.max(1, chars);
        return { runs, tabX, y: l.y, left: first.x, right: lastIt.x + lastIt.w, size, chars, bold: runs.every(r => r.bold || !r.text.trim()), text: runs.map(r => r.text).join('') };
      }).filter(l => l.text.trim());
    }
    const BULLET = /^\s*[•●▪◦○■□‣⁃·\-–—*]\s+/, NUMBERED = /^\s*(\d{1,3}[.)]|[a-zA-Z][.)]|\([a-zA-Z0-9]{1,3}\))\s+/;
    function linesToParas(pagesLines, pageSizes) {
      const sizeCount = {};
      pagesLines.forEach(ls => ls.forEach(l => { const k = Math.round(l.size * 2) / 2; sizeCount[k] = (sizeCount[k] || 0) + l.chars; }));
      const body = +Object.keys(sizeCount).sort((a, b) => sizeCount[b] - sizeCount[a])[0] || 11;
      const paras = [];
      pagesLines.forEach((ls, pi) => {
        const pw = pageSizes[pi].w; let startIdx = paras.length;
        const minLeft = Math.min(...ls.map(l => l.left), pw), maxRight = Math.max(...ls.map(l => l.right), 1), tw = Math.max(maxRight - minLeft, 1);
        let prev = null;
        ls.forEach(l => {
          const mk = r => ({ text: r.text, bold: r.bold, italic: r.italic, font: r.font, sz: Math.max(12, Math.round(r.fs * 2)) });
          const heading = l.size >= body * 1.25 && l.chars < 140 ? (l.size >= body * 1.8 ? 1 : l.size >= body * 1.45 ? 2 : 3) : 0;
          const centered = Math.abs((l.left + l.right) / 2 - pw / 2) < pw * .035 && l.left - minLeft > tw * .12 && l.chars < 110;
          const bullet = !heading && BULLET.test(l.text), numbered = !heading && !bullet && NUMBERED.test(l.text);
          const gap = prev ? prev.y - l.y : 0, lh = Math.max(l.size, prev ? prev.size : l.size) * 1.45;
          const joinable = prev && !heading && !bullet && !numbered && !prev.heading && !prev.centered && !centered && gap < lh * 1.25 && prev.right > minLeft + tw * .82 && Math.abs(l.left - prev.left) < tw * .12 + l.size * 2;
          if (joinable && prev.para) {
            const p = prev.para, lr = p.runs[p.runs.length - 1];
            let t = l.runs.map(mk);
            if (/[a-z]-$/.test(lr.text) && /^[a-z]/.test(t[0].text)) lr.text = lr.text.slice(0, -1); else lr.text += ' ';
            p.runs.push(...t); prev = { ...l, para: p, heading: 0, centered: false }; return;
          }
          const before = prev && gap > lh * 1.9 ? Math.min(Math.round((gap - lh) * 10), 480) : 0;
          const para = { runs: l.runs.map(mk), tabX: l.tabX, before, after: heading ? 80 : 100, align: centered ? 'center' : '' };
          if (heading) { para.style = 'Heading' + heading; para.runs.forEach(r => { r.bold = true; }); }
          if (bullet) { para.runs[0].text = para.runs[0].text.replace(BULLET, ''); para.runs.unshift({ text: '•\t', sz: para.runs[0].sz, font: para.runs[0].font }); para.left = 540; para.hanging = 360; }
          else if (numbered) { const m = NUMBERED.exec(para.runs[0].text); para.runs[0].text = para.runs[0].text.replace(NUMBERED, m[1] + '\t'); para.left = 540; para.hanging = 360; }
          else if (l.left - minLeft > l.size * 1.8 && !centered) para.left = Math.min(Math.round((l.left - minLeft) * 20), 4000);
          paras.push(para);
          prev = { ...l, para, heading, centered };
        });
        if (paras.length > startIdx) paras[startIdx].pageBreak = pi > 0;
        else if (pi > 0) paras.push({ runs: [], pageBreak: true });
      });
      return paras;
    }
    $('#run').onclick = async () => {
      if (!file) return;
      const run = $('#run'); run.disabled = true; hide('save'); $('#summary').textContent = '';
      try {
        say('Opening the PDF…'); progress(-1);
        const pdf = await openPdf(file, $('#pass').value);
        const nums = parseRange($('#pages').value, pdf.numPages), mode = $('#mode').value;
        const first = await pdf.getPage(nums[0]), fv = first.getViewport({ scale: 1 });
        const pageSizes = [], images = [], pagesLines = [], ocrPages = {}; let worker = null, ocrCount = 0, words = 0;
        const getWorker = async () => {
          if (worker) return worker;
          say('Loading the text reader (first time only)…');
          await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
          worker = await Tesseract.createWorker($('#lang').value, 1, { logger: m => { if (m.status === 'recognizing text') say(`Reading scanned page… ${Math.round(m.progress * 100)}%`); } });
          return worker;
        };
        for (let i = 0; i < nums.length; i++) {
          const num = nums[i], page = await pdf.getPage(num), vp = page.getViewport({ scale: 1 });
          pageSizes.push({ w: vp.width, h: vp.height });
          say(`Reading page ${num} (${i + 1} of ${nums.length})…`); progress(Math.round(i / nums.length * 100));
          if (mode === 'images') {
            const c = await renderPage(pdf, num, 1.7), blob = await toBlob(c, 'image/jpeg', .85);
            images.push({ name: `page${i + 1}.jpeg`, blob, w: vp.width, h: vp.height }); c.width = c.height = 1; continue;
          }
          let lines = mode === 'ocr' ? [] : await readLines(page);
          const charsOnPage = lines.reduce((n, l) => n + l.chars, 0);
          if (mode === 'ocr' || (mode === 'auto' && charsOnPage < 12)) {
            const w = await getWorker(), c = await renderPage(pdf, num, 2.4), res = await w.recognize(await toBlob(c, 'image/png'));
            c.width = c.height = 1;
            ocrPages[i] = res.data.text.split(/\n\s*\n/).map(t => t.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean); ocrCount++; lines = [];
          }
          pagesLines.push(lines);
          await nextFrame();
        }
        if (worker) await worker.terminate();
        say('Building the Word file…'); progress(-1);
        let paras = [], sect;
        if (mode === 'images') {
          const W = Math.round(fv.width * 20), H = Math.round(fv.height * 20);
          images.forEach((im, i) => { const s = Math.min(fv.width / im.w, fv.height / im.h) * .995; paras.push({ xml: paraXml({ pageBreak: i > 0, before: 0, after: 0, exact: true, raw: imgXml(`rIdImg${i + 1}`, i + 1, Math.round(im.w * s * 12700), Math.round(im.h * s * 12700), `Page ${nums[i]}`) }) }); });
          sect = { w: W, h: H, top: 0, bottom: 0, side: 0, hdr: 0 };
        } else {
          paras = linesToParas(pagesLines, pageSizes);
          // add OCR text after the matching page break
          const out = [];
          const bodyParas = paras;
          // rebuild in page order: mark paragraphs by page using the pageBreak flags
          let cur = 0; const perPage = [[]];
          bodyParas.forEach(p => { if (p.pageBreak) { cur++; perPage[cur] = []; } perPage[cur].push(p); });
          for (let i = 0; i < nums.length; i++) {
            const group = perPage[i] || [];
            if (ocrPages[i]) {
              const ps = ocrPages[i].map((t, k) => ({ runs: [{ text: t }], pageBreak: i > 0 && k === 0 }));
              if (!ps.length) ps.push({ runs: [], pageBreak: i > 0 });
              out.push(...ps);
            } else out.push(...group);
          }
          paras = out;
          words = paras.reduce((n, p) => n + (p.runs || []).reduce((m, r) => m + (r.text.match(/\S+/g) || []).length, 0), 0);
          const minLefts = pagesLines.map((ls, i) => ls.length ? Math.min(...ls.map(l => l.left)) : 72).filter(Number.isFinite);
          const side = clamp(Math.round(Math.min(...minLefts, 72) * 20), 720, 1800);
          sect = { w: Math.round(fv.width * 20), h: Math.round(fv.height * 20), top: 1200, bottom: 1200, side, hdr: 600 };
          paras.forEach(p => { if (p.tabX && p.tabX.length) p.tabs = [...new Set(p.tabX.map(x => Math.round(x * 20 - sect.side)).filter(v => v > 200))].sort((a, b) => a - b); });
          if (!words && !ocrCount) { progress(null); run.disabled = false; return say('No text was found in this PDF. It may be scanned. Choose "Scanned PDF (OCR)" or "Page pictures", then try again.', 'error'); }
        }
        const blob = await buildDocx(paras, sect, images);
        offer('save', blob, `${base(file.name)}.docx`);
        $('#summary').textContent = mode === 'images' ? `${nums.length} page${nums.length === 1 ? '' : 's'} placed in Word as pictures.` : `${nums.length} page${nums.length === 1 ? '' : 's'} converted · about ${words.toLocaleString('en-US')} words${ocrCount ? ` · ${ocrCount} scanned page${ocrCount === 1 ? '' : 's'} read with OCR` : ''}. Check headings, tables and columns in Word.`;
        say('Done. Your Word file is ready.', 'ok');
      } catch (e) {
        if (e && e.pw) askPassword();
        say(friendly(e) || (/^(Write pages|This PDF has)/.test(e && e.message || '') ? e.message : 'This PDF could not be converted. It may be damaged or very complex.'), 'error');
      }
      progress(null); run.disabled = false;
    };
  }
})();
