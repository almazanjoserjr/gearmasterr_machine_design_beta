// Install button and offline support for the public site.
// The PDF maker lays the sheet out in a hidden frame that the offline copy cannot serve,
// so before making a PDF, put the math and Montserrat styles in the page with their fonts inside.
let gmCss;
window.gmInlineCSS = () => gmCss || (gmCss = (async () => {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r; };
  const data = (b) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
  for (const l of document.querySelectorAll('link[rel=stylesheet][href^="lib/"]')) {
    let css = await (await get(l.href)).text();
    const urls = [...new Set([...css.matchAll(/url\(([^)]+\.woff2)\)/g)].map((m) => m[1]))];
    const fonts = await Promise.all(urls.map(async (u) => data(await (await get(new URL(u, l.href))).blob())));
    urls.forEach((u, i) => { css = css.replaceAll(`url(${u})`, `url(${fonts[i]})`); });
    const st = document.createElement('style'); st.textContent = css; l.after(st);
  }
})().catch(() => { gmCss = null; }));

(() => {
  const UA = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(UA);
  // Browsers inside Facebook, Messenger, Instagram and TikTok cannot install apps.
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|trill|Bytedance/i.test(UA);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const bar = document.querySelector('.folw');
  const btn = document.getElementById('instb');
  const box = document.getElementById('insth');
  const toastEl = document.getElementById('toast');
  let ask = null;

  function say(t, ms) {
    toastEl.textContent = t; toastEl.classList.add('on');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('on'), ms || 4000);
  }
  function show(on) { btn.hidden = !on; bar.classList.toggle('inst', on); }

  if ('serviceWorker' in navigator) {
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.ready.then(() => {
        try {
          if (localStorage.getItem('gm-offline-ok')) return;
          localStorage.setItem('gm-offline-ok', '1');
        } catch (e) { return; }
        say('Saved on this device. You can now open the reviewer offline.', 5000);
      });
    });
  }
  if (standalone) {
    // Ask the phone not to clear stars and quiz progress when storage runs low.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return;
  }

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; show(true); });
  addEventListener('appinstalled', () => { ask = null; show(false); say('App installed. Open GEARMASTERR from your home screen.', 5000); });
  if (isIOS || (isAndroid && inApp)) show(true);

  const steps = () => inApp
    ? `<p>Apps can’t be installed from inside Facebook, Messenger, Instagram or TikTok. Open this site in ${isIOS ? 'Safari' : 'Chrome'} first:</p><ol><li>Tap the <b>⋮</b> or <b>•••</b> menu on this screen.</li><li>Tap <b>Open in browser</b> (or <b>Open in ${isIOS ? 'Safari' : 'Chrome'}</b>).</li><li>Tap <b>Install app</b> again there.</li></ol><button type="button" class="ib" data-i="copy">Copy the link instead</button>`
    : '<ol><li>Tap the <b>Share</b> button (the square with an arrow pointing up). If you don’t see it, tap <b>•••</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Open GEARMASTERR from your home screen once while online, so it is saved for offline use.</li></ol>';

  btn.addEventListener('click', async () => {
    if (ask) {
      const p = ask; ask = null;
      p.prompt();
      const c = await p.userChoice.catch(() => null);
      // A used prompt cannot be shown twice; the browser sends a new one when it is ready.
      if (!ask) show(false);
      if (c && c.outcome === 'dismissed') say('No problem. You can also install from the browser menu (⋮).');
      return;
    }
    box.innerHTML = `<h2>Install the app</h2>${steps()}<button type="button" class="ib alt" data-i="close">Close</button>`;
    box.showModal();
  });
  box.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-i]');
    if (e.target === box || (a && a.dataset.i === 'close')) return box.close();
    if (!a) return;
    const link = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(link); a.textContent = 'Link copied'; }
    catch (err) { a.outerHTML = `<input class="il" readonly aria-label="Site link" value="${link}">`; box.querySelector('.il').select(); }
  });
})();
