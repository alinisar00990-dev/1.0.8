/* Shows your social links and email on the Contact and About pages. Edit assets/config.js to set them. */
(() => {
  const cfg = window.SITE_CONFIG || {}, social = cfg.social || {};
  const NAMES = { instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', x: 'X (Twitter)', telegram: 'Telegram', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', tiktok: 'TikTok', threads: 'Threads', github: 'GitHub' };
  const ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const safe = u => /^https?:\/\//i.test(u || '');
  document.querySelectorAll('[data-socials]').forEach(box => {
    const links = Object.keys(NAMES).filter(k => safe(social[k]));
    box.hidden = !links.length;
    const list = box.querySelector('.social-list'); if (!list) return;
    list.textContent = '';
    links.forEach(k => {
      const a = document.createElement('a');
      a.className = 'btn btn-ghost'; a.href = social[k]; a.target = '_blank'; a.rel = 'noopener noreferrer me';
      a.innerHTML = `<span>${NAMES[k]}</span>${ARROW}`;
      list.append(a);
    });
  });
  document.querySelectorAll('[data-mailline]').forEach(el => {
    const m = cfg.supportEmail;
    if (!m || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { el.hidden = true; return; }
    const a = el.querySelector('a'); a.href = 'mailto:' + m; a.textContent = m; el.hidden = false;
  });
})();
