const $ = id => document.getElementById(id);

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function api(tindakan, data = {}) {
  if (!API_URL.startsWith("http")) throw new Error("URL Web App belum ditetapkan dalam config.js.");
  let r;
  try {
    // text/plain mengelakkan sekatan CORS pada Apps Script
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ tindakan, ...data })
    });
    r = await res.json();
  } catch (e) {
    throw new Error("Tidak dapat berhubung dengan pelayan. Semak internet dan cuba lagi.");
  }
  if (!r.ok) throw new Error(r.mesej);
  return r;
}

function sibuk(on) { $("sibuk").hidden = !on; }

function mesej(teks, jenis = "ralat") {
  const el = $("mesej");
  el.textContent = teks || "";
  el.className = "mesej " + jenis;
  el.hidden = !teks;
  if (teks) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

const logo = $("logo");
logo.onerror = () => { logo.style.visibility = "hidden"; };
logo.src = LOGO_DRIVE;
