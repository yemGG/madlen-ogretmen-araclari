// Shared helpers
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function askAI(task, payload) {
  const r = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, payload }),
  });
  let data = {};
  try { data = await r.json(); } catch {}
  if (!r.ok || !data.ok) throw new Error(data.error || "Bağlantı hatası. Lütfen tekrar deneyin.");
  return data.result;
}

function busy(btn, on, label) {
  if (on) {
    btn.dataset.label = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spin"></span> ${label || "Çalışıyor…"}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.label || btn.innerHTML;
  }
}

function showError(box, msg) {
  box.innerHTML = `<div class="err">⚠️ ${esc(msg)}</div>`;
}

function downloadCSV(name, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function saveDraft(key, ids) {
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    try { const v = localStorage.getItem(key + id); if (v && !el.value) el.value = v; } catch {}
    el.addEventListener("input", () => { try { localStorage.setItem(key + id, el.value); } catch {} });
  });
}
