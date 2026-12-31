const $ = id => document.getElementById(id);
const DEFAULTS = { token: "", limit: 5, mode: "smart", cacheMin: 5, saveCollection: -1, showSaveButtons: true,
  startMin: false, autoHide: true, showCovers: true, theme: "auto", width: 360, maxHeight: 70 };
const keys = Object.keys(DEFAULTS);
const syncKeys = keys.filter(k => k !== "token");

async function loadCollections(token, selected) {
  if (!token) return;
  const h = { headers: { Authorization: "Bearer " + token } };
  try {
    const [roots, kids] = await Promise.all(["collections", "collections/childrens"].map(p =>
      fetch("https://api.raindrop.io/rest/v1/" + p, h).then(r => r.ok ? r.json() : { items: [] })));
    const all = [...(roots.items || []), ...(kids.items || [])];
    const byParent = {};
    all.forEach(c => { const p = c.parent ? c.parent.$id : 0; (byParent[p] = byParent[p] || []).push(c); });
    const sel = $("saveCollection");
    sel.innerHTML = '<option value="-1">Unsorted</option>';
    const walk = (p, depth) => (byParent[p] || []).sort((a, b) => a.title.localeCompare(b.title)).forEach(c => {
      sel.add(new Option("\u00a0\u00a0".repeat(depth) + c.title, c._id)); walk(c._id, depth + 1); });
    walk(0, 0);
    sel.value = String(selected);
  } catch (_) {}
}

chrome.storage.sync.get(null, async d => {
  const { token } = await chrome.storage.local.get("token");
  const s = { ...DEFAULTS, ...d, token: token || d.token || "" };
  for (const k of keys) { const el = $(k); el.type === "checkbox" ? el.checked = !!s[k] : el.value = s[k]; }
  loadCollections(s.token, s.saveCollection);
});

chrome.commands.getAll(cmds => {
  const c = cmds.find(x => x.name === "toggle-panel");
  $("shortcut").textContent = (c && c.shortcut) || "not set";
});
$("shortcuts").onclick = e => { e.preventDefault(); chrome.tabs.create({ url: "chrome://extensions/shortcuts" }); };

$("test").onclick = async () => {
  const token = $("token").value.trim();
  $("testResult").textContent = "Checking…";
  try {
    const r = await fetch("https://api.raindrop.io/rest/v1/user", { headers: { Authorization: "Bearer " + token } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const u = (await r.json()).user;
    $("testResult").textContent = `Connected as ${u.fullName || u.email || "your account"}${u.pro ? " (Pro)" : ""}.`;
    loadCollections(token, $("saveCollection").value);
  } catch (e) { $("testResult").textContent = "Failed: " + e.message; }
};

$("resetPos").onclick = () => chrome.storage.local.remove("rdPanel", () => {
  $("status").textContent = "Panel position reset."; setTimeout(() => $("status").textContent = "", 2000); });

$("save").onclick = () => {
  const out = {};
  for (const k of keys) {
    const el = $(k);
    out[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) || DEFAULTS[k] : el.value.trim();
  }
  if (Number($("cacheMin").value) === 0) out.cacheMin = 0;
  out.saveCollection = Number(out.saveCollection);
  const { token } = out; delete out.token;
  chrome.storage.local.set({ token });
  chrome.storage.sync.remove("token");
  chrome.storage.sync.set(out, () => { $("status").textContent = "Saved. Refresh Google to apply."; setTimeout(() => $("status").textContent = "", 2500); });
};

// ---- Extra Google domains ----
const BUILT_IN = chrome.runtime.getManifest().content_scripts[0].matches.map(u => u.replace(/^https:\/\/www\./, "").replace(/\/search\*$/, ""));
BUILT_IN.forEach(d => { const s = document.createElement("span"); s.className = "chip"; s.textContent = d; $("builtIn").appendChild(s); });
const originsFor = d => [`https://www.${d}/*`, `https://${d}/*`];
const normalise = s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[\/?#]/)[0];
const flash = t => { $("status").textContent = t; setTimeout(() => $("status").textContent = "", 2500); };

function renderDomains() {
  chrome.storage.sync.get({ extraDomains: [] }, ({ extraDomains }) => {
    const ul = $("extraList"); ul.innerHTML = "";
    extraDomains.forEach(d => {
      const li = document.createElement("li");
      li.textContent = d + " ";
      const b = document.createElement("button"); b.textContent = "Remove"; b.type = "button";
      b.onclick = async () => {
        await chrome.permissions.remove({ origins: originsFor(d) }).catch(() => {});
        chrome.storage.sync.set({ extraDomains: extraDomains.filter(x => x !== d) }, renderDomains);
      };
      li.appendChild(b); ul.appendChild(li);
    });
  });
}
renderDomains();

$("addDomain").onclick = () => {
  const d = normalise($("newDomain").value);
  if (!/^google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(d)) return flash("Enter a Google domain, e.g. google.co.jp");
  if (BUILT_IN.includes(d)) return flash(d + " is already built in.");
  // Must be called directly from the click so Chrome shows its permission prompt.
  chrome.permissions.request({ origins: originsFor(d) }, granted => {
    if (!granted) return flash("Permission not granted.");
    chrome.storage.sync.get({ extraDomains: [] }, ({ extraDomains }) => {
      if (!extraDomains.includes(d)) extraDomains.push(d);
      chrome.storage.sync.set({ extraDomains }, () => { $("newDomain").value = ""; renderDomains(); flash("Added " + d + ". Refresh Google to use it."); });
    });
  });
};
$("newDomain").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("addDomain").click(); } });
