/* Zugangsschutz: Die eigentliche Seite liegt verschlüsselt in assets/site.enc (AES-GCM, Schlüssel per PBKDF2 aus dem Passwort).
   Ein richtiges Passwort wird auf dem Gerät gemerkt, damit Freunde es nur einmal eingeben. */
(() => {
  const K = 'lagebild-zugang';
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  let enc = null;
  const load = () => enc || (enc = fetch('assets/site.enc', { cache: 'no-cache' }).then((r) => r.json()));
  async function open(pw) {
    const e = await load();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(e.salt), iterations: e.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.ct));
    return new TextDecoder().decode(buf);
  }
  /* GitHub Pages erlaubt Browsern, Dateien 10 Minuten ungeprüft wiederzuverwenden. Nach einer Veröffentlichung träfe sonst die neue Seite
     auf alte Skripte. Deshalb vor dem Anzeigen alle Skripte und Stile samt importierter Module abgleichen, höchstens 2,5 s lang. */
  function abgleichen(html) {
    const da = new Set();
    const hol = async (url) => {
      if (da.has(url) || url.includes('/vendor/')) return; da.add(url);
      const t = await (await fetch(url, { cache: 'no-cache' })).text();
      if (/\.js$/.test(url)) await Promise.all([...t.matchAll(/(?:\bfrom |\bimport\()'(\.\/[\w.\/-]+\.js)'/g)].map((m) => hol(new URL(m[1], url).href)));
    };
    const alle = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="(assets\/[^"]+\.(?:js|css))"/g)].map((m) => hol(new URL(m[1], location.href).href).catch(() => {}));
    return Promise.race([Promise.all(alle), new Promise((r) => setTimeout(r, 2500))]);
  }
  async function show(html) { await abgleichen(html); document.open(); document.write(html); document.close(); }
  if (window.LICHT) LICHT.knopf(document.body, null, 'gate-l');
  const f = document.getElementById('f'), pw = document.getElementById('pw'), err = document.getElementById('err');
  let saved = null; try { saved = localStorage.getItem(K); } catch (x) { /* privat */ }
  if (saved) open(saved).then(show).catch(() => { try { localStorage.removeItem(K); } catch (x) { /* */ } });
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const b = f.querySelector('button'); b.disabled = true; err.textContent = '';
    try { const html = await open(pw.value); try { localStorage.setItem(K, pw.value); } catch (x) { /* */ } await show(html); }
    catch (x) { err.textContent = 'Das Passwort stimmt nicht.'; b.disabled = false; pw.select(); }
  });
})();
