const $ = id => document.getElementById(id);
const DEFAULTS = { token: "", limit: 5, mode: "smart", cacheMin: 5, saveCollection: -1, showSaveButtons: true,
  startMin: false, autoHide: true, showCovers: true, theme: "auto", width: 360, maxHeight: 70 };
const keys = Object.keys(DEFAULTS);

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

chrome.storage.sync.get(null, d => {
  const s = { ...DEFAULTS, ...d };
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
  chrome.storage.sync.set(out, () => { $("status").textContent = "Saved. Refresh Google to apply."; setTimeout(() => $("status").textContent = "", 2500); });
};
