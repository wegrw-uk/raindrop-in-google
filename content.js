(async () => {
  if (window.__rdLoaded || !chrome.runtime?.id) return;   // never run twice on the same page
  window.__rdLoaded = true;
  const S = { startMin: false, autoHide: true, showCovers: true, showSaveButtons: true, theme: "auto",
    width: 360, maxHeight: 70, ...(await chrome.storage.sync.get(null)) };
  if (S.theme !== "auto") document.documentElement.dataset.rdTheme = S.theme;
  const q = new URLSearchParams(location.search).get("q");
  if (!q || document.getElementById("rd-panel")) return;
  const esc = s => String(s || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
  const words = q.toLowerCase().replace(/-("[^"]*"|\S+)/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu) || [];
  const matches = t => t && words.some(w => w.length > 2 && t.toLowerCase().includes(w));
  const clip = (s, n = 160) => s.length > n ? s.slice(0, n - 1) + "…" : s;

  function snippet(i) {
    const hl = i.highlights.find(matches);
    if (hl) return `<div class="rd-snip rd-hl">“${esc(clip(hl))}”</div>`;
    if (matches(i.note)) return `<div class="rd-snip rd-note">Note: ${esc(clip(i.note))}</div>`;
    return i.excerpt ? `<div class="rd-excerpt">${esc(clip(i.excerpt))}</div>` : "";
  }

  const card = i => `
    <div class="rd-item">
      ${S.showCovers && i.cover ? `<img class="rd-cover" src="${esc(i.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
      <div class="rd-body">
        <a class="rd-main" href="${esc(i.link)}">
          <div class="rd-title">${i.important ? `<span class="rd-star" title="Important">★</span> ` : ""}${esc(i.title)}</div>
          <div class="rd-meta"><span class="rd-domain">${esc(i.domain)}</span>${i.collectionName ? ` · <span class="rd-col">${esc(i.collectionName)}</span>` : ""}</div>
          ${snippet(i)}
          ${i.tags.length ? `<div class="rd-tags">${i.tags.map(t => "#" + esc(t)).join(" ")}</div>` : ""}
        </a>
        <div class="rd-actions" data-id="${i.id}">
          <button class="rd-act" data-act="star" title="Toggle important">${i.important ? "★ Unmark" : "☆ Important"}</button>
          <button class="rd-act" data-act="tags" title="Edit tags">Tags</button>
          <button class="rd-act rd-danger" data-act="trash" title="Move to Raindrop Trash">Trash</button>
          <a class="rd-edit" target="_blank" href="https://app.raindrop.io/my/${i.collection}/item/${i.id}/edit">Open in Raindrop</a>
        </div>
        <form class="rd-tagform" hidden><input value="${esc(i.tags.join(", "))}" placeholder="tag1, tag2"><button>Save</button></form>
      </div>
    </div>`;

  // "Save to Raindrop" buttons on Google's own results.
  (function addSaveButtons() {
    if (!S.showSaveButtons) return;
    const links = [...document.querySelectorAll("#search a:has(h3)")]
      .filter(a => /^https?:/.test(a.href) && !a.closest("#rd-panel") && !a.dataset.rdDone);
    if (!links.length) return;
    links.forEach(a => a.dataset.rdDone = "1");
    const urls = [...new Set(links.map(a => a.href))];
    chrome.runtime.sendMessage({ type: "checkSaved", urls }, res => { void chrome.runtime.lastError;
      if (!res || res.error) return;
      for (const a of links) {
        const b = document.createElement("button");
        b.className = "rd-save";
        const mark = id => { b.textContent = "✓ Saved in Raindrop"; b.classList.add("rd-saved"); b.title = "Open in Raindrop";
          b.onclick = ev => { ev.preventDefault(); window.open(`https://app.raindrop.io/my/0/item/${id}/edit`, "_blank"); }; };
        if (res.saved[a.href]) mark(res.saved[a.href]);
        else {
          b.textContent = "+ Save to Raindrop";
          b.onclick = ev => {
            ev.preventDefault(); b.disabled = true; b.textContent = "Saving…";
            chrome.runtime.sendMessage({ type: "save", link: a.href, title: a.querySelector("h3").textContent }, r => { void chrome.runtime.lastError;
              b.disabled = false;
              if (!r || r.error) { b.textContent = "Save failed, retry"; return; }
              mark(r.item.id);
            });
          };
        }
        // Own row at the end of the result, isolated from Google's layout styles.
        const wrap = document.createElement("div");
        wrap.className = "rd-save-wrap";
        wrap.appendChild(b);
        const root = a.closest(".MjjYud, .g, [data-hveid]") || a.parentElement;
        root.appendChild(wrap);
      }
    });
  })();

  chrome.runtime.sendMessage({ type: "search", query: q }, res => { void chrome.runtime.lastError;
    if (!res || (res.items && !res.items.length)) return;
    const panel = document.createElement("div");
    panel.id = "rd-panel";
    const head = `<div class="rd-head" title="Drag to move, double-click to reset position"><span class="rd-grip">⠿</span><span class="rd-htitle">Raindrop <span class="rd-count"></span></span>
      <a href="https://app.raindrop.io/my/0/${encodeURIComponent(q)}" target="_blank">See all</a>
      <button class="rd-min" title="Minimise">–</button><button class="rd-close" title="Hide (use your shortcut to bring back)">×</button></div><div class="rd-content">`;

    if (res.error) {
      panel.innerHTML = head + (res.error === "no-token"
        ? `<p>Add your Raindrop token in the extension options.</p>`
        : `<p>Raindrop error: ${esc(res.error)}</p>`) + "</div>";
    } else {
      const limit = res.limit || 5;
      const counts = new Map();
      res.items.forEach(i => counts.set(i.collection, (counts.get(i.collection) || 0) + 1));
      const cols = [...counts.keys()];
      const chips = cols.length > 1 ? `<div class="rd-chips">
        <button class="rd-chip rd-on" data-col="all">All</button>
        ${cols.map(c => { const i = res.items.find(x => x.collection === c);
          return `<button class="rd-chip" data-col="${c}">${esc(i.collectionName || "Unsorted")} <span>${counts.get(c)}</span></button>`; }).join("")}
      </div>` : "";
      panel.innerHTML = head + chips + `<div class="rd-list"></div></div>`;
      panel.querySelector(".rd-count").textContent = `(${res.items.length})`;
      const list = panel.querySelector(".rd-list");
      const render = col => {
        const items = res.items.filter(i => col === "all" || String(i.collection) === col).slice(0, limit);
        list.innerHTML = items.map(card).join("");
        list.querySelectorAll("img.rd-cover").forEach(img => img.onerror = () => img.remove());
      };
      const send = m => new Promise(r => chrome.runtime.sendMessage(m, r));
      list.addEventListener("click", async e => {
        const btn = e.target.closest(".rd-act"); if (!btn) return;
        const box = btn.closest(".rd-item"), id = Number(btn.parentElement.dataset.id);
        const item = res.items.find(x => x.id === id);
        if (btn.dataset.act === "tags") { const f = box.querySelector(".rd-tagform"); f.hidden = !f.hidden; if (!f.hidden) f.querySelector("input").focus(); return; }
        if (btn.dataset.act === "trash" && !confirm(`Move "${item.title}" to Raindrop Trash?`)) return;
        btn.disabled = true;
        const changes = btn.dataset.act === "star" ? { important: !item.important } : null;
        const r = await send(changes ? { type: "update", id, changes } : { type: "trash", id });
        btn.disabled = false;
        if (r && r.error) return alert("Raindrop error: " + r.error);
        if (changes) { item.important = changes.important; render(current); }
        else { res.items = res.items.filter(x => x.id !== id); render(current); }
      });
      list.addEventListener("submit", async e => {
        e.preventDefault();
        const f = e.target, id = Number(f.closest(".rd-item").querySelector(".rd-actions").dataset.id);
        const tags = f.querySelector("input").value.split(",").map(t => t.trim()).filter(Boolean);
        const r = await send({ type: "update", id, changes: { tags } });
        if (r && r.error) return alert("Raindrop error: " + r.error);
        res.items.find(x => x.id === id).tags = tags; render(current);
      });
      let current = "all";
      render("all");
      panel.querySelectorAll(".rd-chip").forEach(b => b.onclick = () => {
        panel.querySelectorAll(".rd-chip").forEach(x => x.classList.toggle("rd-on", x === b));
        current = b.dataset.col; render(current);
      });
    }

    document.querySelectorAll("#rd-panel").forEach(p => p.remove());
    panel.classList.add("rd-float");
    panel.style.width = S.width + "px";
    panel.style.maxHeight = S.maxHeight + "vh";
    // Sit above Google's sticky header so the panel can be dragged at the top of the page.
    // Popups are handled by auto-hide; without it, stay low so popups draw on top.
    panel.style.zIndex = S.autoHide ? "2147483000" : "1";
    document.body.appendChild(panel);

    // Floating, draggable, minimisable; position and state remembered.
    const clamp = () => {
      const r = panel.getBoundingClientRect();
      panel.style.left = Math.min(Math.max(0, r.left), innerWidth - Math.min(r.width, 120)) + "px";
      panel.style.top = Math.min(Math.max(0, r.top), innerHeight - 40) + "px";
    };
    const saveState = () => chrome.storage.local.set({ rdPanel: {
      left: panel.style.left, top: panel.style.top, min: panel.classList.contains("rd-minimised"), w: panel.style.width, h: panel.style.height } });
    const setMin = m => { panel.classList.toggle("rd-minimised", m);
      const b = panel.querySelector(".rd-min"); b.textContent = m ? "+" : "–"; b.title = m ? "Expand" : "Minimise"; };
    chrome.storage.local.get("rdPanel", ({ rdPanel: s }) => {
      if (s && s.left) { panel.style.left = s.left; panel.style.top = s.top; panel.style.right = "auto"; clamp(); }
      if (s && s.w) { panel.style.width = s.w; panel.style.height = s.h; }
      if (S.startMin || (s && s.min)) setMin(true);
    });
    panel.querySelector(".rd-close").onclick = () => panel.classList.add("rd-closed");
    panel.querySelector(".rd-min").onclick = () => { setMin(!panel.classList.contains("rd-minimised")); saveState(); };
    const hd = panel.querySelector(".rd-head");
    hd.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("a, button")) return;
      e.preventDefault();
      const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      panel.classList.add("rd-dragging");
      const move = ev => { panel.style.right = "auto"; panel.style.left = (ev.clientX - dx) + "px"; panel.style.top = (ev.clientY - dy) + "px"; };
      const up = () => { removeEventListener("pointermove", move, true); removeEventListener("pointerup", up, true); removeEventListener("pointercancel", up, true);
        panel.classList.remove("rd-dragging"); clamp(); saveState(); };
      addEventListener("pointermove", move, true); addEventListener("pointerup", up, true); addEventListener("pointercancel", up, true);
    });
    hd.addEventListener("dblclick", e => { if (e.target.closest("a, button")) return;
      panel.style.left = panel.style.top = panel.style.right = ""; saveState(); });
    addEventListener("resize", () => { if (panel.style.left) clamp(); });
    // Resizable from the bottom-right corner; size remembered.
    // Size only changes when you drag the corner; saved on release.
    let before = null;
    panel.addEventListener("pointerdown", () => { const r = panel.getBoundingClientRect(); before = r.width + "x" + r.height; });
    addEventListener("pointerup", () => {
      if (before === null || panel.classList.contains("rd-minimised")) return;
      const r = panel.getBoundingClientRect();
      if (r.width + "x" + r.height !== before) {
        panel.style.width = Math.round(r.width) + "px"; panel.style.height = Math.round(r.height) + "px"; saveState(); }
      before = null;
    });
    // Keyboard shortcut: show/hide the panel.
    chrome.runtime.onMessage.addListener(m => { if (m.type === "toggle-panel") panel.classList.toggle("rd-closed"); });
    chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.rdPanel && !ch.rdPanel.newValue) {
      panel.style.left = panel.style.top = panel.style.right = panel.style.height = ""; panel.style.width = S.width + "px"; } });
    // Hide the floating panel while any Google popup/dialog is open so it never covers it.
    if (!S.autoHide) return;
    const isOpen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
    const check = () => {
      const open = [...document.querySelectorAll('[role="dialog"], [role="menu"], [aria-modal="true"]')]
        .some(el => !panel.contains(el) && isOpen(el));
      panel.classList.toggle("rd-hidden", open);
    };
    let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(check, 50); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "aria-hidden"] });
  });
})();