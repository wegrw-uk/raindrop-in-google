chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

const STOP = new Set("a an and are as at be best by can do does for from how i in is it my of on or the to vs what when where which who why with you your near me top free".split(" "));
const API = "https://api.raindrop.io/rest/v1/raindrops/0";
let CACHE_MS = 5 * 60 * 1000;
const DEFAULTS = { limit: 5, mode: "smart", cacheMin: 5, saveCollection: -1 };
async function settings() {
  const sync = await chrome.storage.sync.get(null);
  let { token } = await chrome.storage.local.get("token");
  if (!token && sync.token) { token = sync.token; await chrome.storage.local.set({ token }); await chrome.storage.sync.remove("token"); }
  delete sync.token;
  const s = { ...DEFAULTS, ...sync, token };
  CACHE_MS = Math.max(0, Number(s.cacheMin)) * 60 * 1000;
  return s;
}

// Keyboard shortcut (customisable at chrome://extensions/shortcuts) toggles the panel.
chrome.commands.onCommand.addListener(async cmd => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id) chrome.tabs.sendMessage(tab.id, { type: cmd }).catch(() => {});
});

async function rdSearch(token, search) {
  const r = await fetch(`${API}?perpage=50&sort=score&search=${encodeURIComponent(search)}`,
    { headers: { Authorization: "Bearer " + token } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return (await r.json()).items || [];
}

// Split a query into quoted phrases, excluded terms (-word / -"phrase") and plain keywords.
function parseQuery(q) {
  const phrases = [], excludes = [], all = [];
  const re = /(-?)"([^"]+)"|(-?)([^\s"]+)/g;
  let m;
  while ((m = re.exec(q))) {
    if (m[2] !== undefined) (m[1] ? excludes : phrases).push(m[2].toLowerCase().trim());
    else if (m[3]) { if (m[4].length > 1) excludes.push(m[4].toLowerCase()); }
    else all.push(...(m[4].toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu) || []));
  }
  let words = all.filter(w => !STOP.has(w) && w.length > 1);
  if (!words.length && !phrases.length) words = all;
  return { phrases, excludes, words };
}

const quote = p => `"${p}"`;
const exclStr = ex => ex.map(e => e.includes(" ") ? `-"${e}"` : `-${e}`).join(" ");

function score(item, terms, rankBonus) {
  const title = (item.title || "").toLowerCase();
  const tags = (item.tags || []).map(t => t.toLowerCase());
  const domain = (item.domain || "").toLowerCase();
  const text = ((item.excerpt || "") + " " + (item.note || "") + " " +
    (item.highlights || []).map(h => h.text || "").join(" ")).toLowerCase();
  let s = 0, hit = 0;
  for (const w of terms) {
    let m = false;
    if (tags.some(t => t === w)) { s += 6; m = true; } else if (tags.some(t => t.includes(w))) { s += 4; m = true; }
    if (title.includes(w)) { s += 5; m = true; }
    if (domain.includes(w)) { s += 3; m = true; }
    if (text.includes(w)) { s += 1; m = true; }
    if (m) hit++;
  }
  if (terms.length) s += (hit / terms.length) * 10;     // reward covering more of the query
  s += rankBonus;                                       // Raindrop's own relevance (full text, meaning)
  const ageDays = (Date.now() - new Date(item.created || 0)) / 864e5;
  s += Math.max(0, 2 - ageDays / 365);                  // small boost for newer bookmarks
  return s;
}

// Collection id -> name, cached for an hour.
async function getCollections(token) {
  const c = (await chrome.storage.session.get("collections")).collections;
  if (c && Date.now() - c.t < 3600e3) return c.map;
  const h = { headers: { Authorization: "Bearer " + token } };
  const [roots, kids] = await Promise.all(["collections", "collections/childrens"].map(p =>
    fetch("https://api.raindrop.io/rest/v1/" + p, h).then(r => r.ok ? r.json() : { items: [] })));
  const map = { "-1": "Unsorted" };
  [...(roots.items || []), ...(kids.items || [])].forEach(x => map[x._id] = x.title);
  await chrome.storage.session.set({ collections: { t: Date.now(), map } });
  return map;
}

async function runSearch(token, query, limit, mode = "smart") {
  const { phrases, excludes, words } = parseQuery(query);
  const terms = [...phrases, ...words];
  if (!terms.length) return [];
  const ex = exclStr(excludes);
  const found = new Map();   // id -> { item, bonus }
  const add = (list, weight) => list.forEach((i, pos) => {
    const bonus = weight * (1 - pos / list.length);
    const cur = found.get(i._id);
    if (!cur) found.set(i._id, { item: i, bonus });
    else cur.bonus = Math.max(cur.bonus, bonus);
  });

  const pre = mode === "info" ? "info:" : "";
  const strict = pre + [...phrases.map(quote), ...words, ex].filter(Boolean).join(" ");
  add(await rdSearch(token, strict), 8);

  // Any-word fallback: phrases stay required, each keyword searched on its own.
  if (mode !== "strict" && found.size < limit && words.length > 1) {
    const base = pre + [...phrases.map(quote), ex].filter(Boolean).join(" ");
    const lists = await Promise.all(words.slice(0, 5).map(w => rdSearch(token, (base + " " + w).trim())));
    lists.forEach(l => add(l, 3));
  }

  return [...found.values()]
    .map(({ item, bonus }) => ({ i: item, s: score(item, terms, bonus) }))
    .sort((a, b) => b.s - a.s).slice(0, Math.max(limit * 4, 20))
    .map(({ i }) => ({
      id: i._id, collection: (i.collection && i.collection.$id) || 0,
      title: i.title, link: i.link, excerpt: i.excerpt, domain: i.domain, tags: i.tags || [],
      cover: i.cover || "", important: !!i.important, note: i.note || "",
      highlights: (i.highlights || []).map(h => h.text).filter(Boolean).slice(0, 5)
    }));
}

async function api(token, method, path, body) {
  const r = await fetch("https://api.raindrop.io/rest/v1/" + path, {
    method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

// After any change, drop cached searches and saved-link checks so the page reflects it.
async function invalidate() {
  const all = await chrome.storage.session.get(null);
  await chrome.storage.session.remove(Object.keys(all).filter(k => k.startsWith("q2:") || k.startsWith("ex:")));
}

// Which of these URLs are already saved? Returns { url: id }.
async function checkSaved(token, urls) {
  const out = {}, todo = [];
  const cache = await chrome.storage.session.get(urls.map(u => "ex:" + u));
  for (const u of urls) {
    const c = cache["ex:" + u];
    if (c && Date.now() - c.t < CACHE_MS) { if (c.id) out[u] = c.id; } else todo.push(u);
  }
  if (todo.length) {
    const found = {};
    const batch = await api(token, "POST", "import/url/exists", { urls: todo });
    if (batch.ids && batch.ids.length) {
      // The batch call doesn't say which URL matched, so check those individually.
      await Promise.all(todo.map(async u => {
        const r = await api(token, "POST", "import/url/exists", { urls: [u] }).catch(() => null);
        if (r && r.ids && r.ids.length) found[u] = r.ids[0];
      }));
    }
    const save = {};
    todo.forEach(u => { save["ex:" + u] = { t: Date.now(), id: found[u] || 0 }; if (found[u]) out[u] = found[u]; });
    await chrome.storage.session.set(save);
  }
  return out;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "search") {
    (async () => {
      const { token } = await settings();
      if (!token) return sendResponse({ error: "no-token" });
      try {
        if (msg.type === "checkSaved") return sendResponse({ saved: await checkSaved(token, msg.urls) });
        let res;
        if (msg.type === "save") res = await api(token, "POST", "raindrop", { link: msg.link, title: msg.title, pleaseParse: {}, collection: { $id: Number((await settings()).saveCollection) || -1 } });
        else if (msg.type === "update") res = await api(token, "PUT", "raindrop/" + msg.id, msg.changes);
        else if (msg.type === "trash") res = await api(token, "DELETE", "raindrop/" + msg.id);
        else return sendResponse({ error: "unknown" });
        await invalidate();
        sendResponse({ ok: true, item: res.item ? { id: res.item._id, collection: (res.item.collection && res.item.collection.$id) || -1 } : null });
      } catch (e) { sendResponse({ error: String(e.message || e) }); }
    })();
    return true;
  }
  (async () => {
    const { token, limit, mode } = await settings();
    if (!token) return sendResponse({ error: "no-token" });
    const key = "q2:" + limit + ":" + mode + ":" + msg.query.trim().toLowerCase();
    const cached = (await chrome.storage.session.get(key))[key];
    if (cached && Date.now() - cached.t < CACHE_MS) return sendResponse({ items: cached.items, limit });
    try {
      const [items, cols] = await Promise.all([runSearch(token, msg.query, limit, mode), getCollections(token).catch(() => ({}))]);
      items.forEach(i => i.collectionName = cols[i.collection] || "");
      await chrome.storage.session.set({ [key]: { t: Date.now(), items } });
      sendResponse({ items, limit });
    } catch (e) { sendResponse({ error: String(e.message || e) }); }
  })();
  return true;
});

// Clear cached results when settings change (e.g. new token or result count).
chrome.storage.onChanged.addListener((_c, area) => { if (area === "sync" || (area === "local" && _c.token)) chrome.storage.session.clear(); });
// ---- Extra Google domains added by the user in Settings ----
const originsFor = d => [`https://www.${d}/*`, `https://${d}/*`];
async function syncExtraDomains() {
  const { extraDomains = [] } = await chrome.storage.sync.get("extraDomains");
  const matches = [];
  for (const d of extraDomains) {
    if (await chrome.permissions.contains({ origins: originsFor(d) }))
      matches.push(`https://www.${d}/search*`, `https://${d}/search*`);
  }
  try { await chrome.scripting.unregisterContentScripts({ ids: ["rd-extra"] }); } catch (_) {}
  if (matches.length) await chrome.scripting.registerContentScripts([{
    id: "rd-extra", matches, js: ["content.js"], css: ["content.css"], runAt: "document_idle", persistAcrossSessions: true }]);
}
chrome.runtime.onInstalled.addListener(syncExtraDomains);
chrome.runtime.onStartup.addListener(syncExtraDomains);
chrome.permissions.onAdded.addListener(syncExtraDomains);
chrome.permissions.onRemoved.addListener(syncExtraDomains);
chrome.storage.onChanged.addListener((ch, area) => { if (area === "sync" && ch.extraDomains) syncExtraDomains(); });
