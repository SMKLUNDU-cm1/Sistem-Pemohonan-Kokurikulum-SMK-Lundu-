let token = "";
try { token = sessionStorage.getItem("token") || ""; } catch (e) {}
let D, semua = [], tapisan = [], katAktif = "beruniform";

const simpanToken = t => { token = t; try { sessionStorage.setItem("token", t); } catch (e) {} };
const kunciP = x => (x.kelas + "|" + x.nama).toUpperCase();
const susun = (a, b) => a.localeCompare(b, "ms", { numeric: true });

function keluar() {
  simpanToken("");
  D = null;
  $("papan").hidden = true;
  $("login").hidden = false;
  $("jadual").innerHTML = "";
}

async function jalan(fn) {
  mesej("");
  sibuk(true);
  try { await fn(); }
  catch (e) {
    if (e.message.startsWith("Sesi tamat")) keluar();
    mesej(e.message);
  }
  sibuk(false);
}

async function muat() {
  D = await api("dashboard", { token });
  $("login").hidden = true;
  $("papan").hidden = false;
  const peta = new Map(D.permohonan.map(m => [kunciP(m), m]));
  semua = D.pelajar.map(p => ({ ...p, m: peta.get(kunciP(p)) || null }))
    .sort((a, b) => susun(a.kelas, b.kelas) || susun(a.nama, b.nama));
  lukis();
}

function lukis() {
  const sudah = semua.filter(p => p.m).length, jumlah = semua.length;
  $("status").innerHTML = D.dikunci
    ? '<span class="lencana tutup">🔒 Permohonan DIKUNCI</span>'
    : '<span class="lencana buka">🔓 Permohonan DIBUKA</span>';
  $("btnKunci").textContent = D.dikunci ? "Buka semula" : "Kunci permohonan";
  $("btnKunci").className = "btn " + (D.dikunci ? "utama" : "bahaya");

  const belumJ = j => semua.filter(p => !p.m && p.jantina === j).length;
  $("kpi").innerHTML = [
    ["Jumlah pelajar", jumlah, ""],
    ["Sudah memohon", sudah, (jumlah ? Math.round(sudah / jumlah * 100) : 0) + "%"],
    ["Belum memohon", jumlah - sudah, `${belumJ("LELAKI")} lelaki · ${belumJ("PEREMPUAN")} perempuan`]
  ].map(([t, n, k]) => `<div class="kad"><span>${t}</span><strong>${n}</strong><small>${k}</small></div>`).join("");

  const kelas = [...new Set(semua.map(p => p.kelas))].sort(susun);
  $("kelasBar").innerHTML = kelas.map(k => {
    const s = semua.filter(p => p.kelas === k), n = s.filter(p => p.m).length;
    return `<div class="baris"><span>${esc(k)}</span><div class="trek"><i class="p1" style="width:${n / s.length * 100}%"></i></div><b>${n}/${s.length}</b></div>`;
  }).join("");

  const pilihKelas = $("fKelas").value, pilihUnit = $("fUnit").value;
  $("fKelas").innerHTML = '<option value="">Semua kelas</option>' + kelas.map(k => `<option>${esc(k)}</option>`).join("");
  $("fKelas").value = pilihKelas;
  $("fUnit").innerHTML = '<option value="">Semua unit (pilihan pertama)</option>' + D.kategori.map(k =>
    `<optgroup label="${esc(k.tajuk)}">${D.unit[k.kunci].map(u => `<option value="${k.kunci}|${esc(u)}">${esc(u)}</option>`).join("")}</optgroup>`).join("");
  $("fUnit").value = pilihUnit;

  lukisPermintaan();
  lukisJadual();
}

function lukisPermintaan() {
  $("tabKat").innerHTML = D.kategori.map(k =>
    `<button class="btn ${k.kunci === katAktif ? "utama" : ""}" data-k="${k.kunci}">${esc(k.tajuk)}</button>`).join("");
  const kira = D.unit[katAktif].map(u => {
    const c = [0, 1, 2].map(i => semua.filter(p => p.m && p.m.pilihan[katAktif][i] === u).length);
    return { u, c, t: c[0] + c[1] + c[2] };
  }).sort((a, b) => b.c[0] - a.c[0] || b.t - a.t);
  const maks = Math.max(1, ...kira.map(x => x.t));
  $("permintaan").innerHTML = kira.map(x => `<div class="baris unit"><span>${esc(x.u)}</span>
    <div class="trek">${x.c.map((n, i) => `<i class="p${i + 1}" style="width:${n / maks * 100}%" title="Pilihan ${i + 1}: ${n}"></i>`).join("")}</div>
    <b>${x.c.join(" · ")}</b></div>`).join("");
}

function lukisJadual() {
  const k = $("fKelas").value, s = $("fStatus").value, q = $("fCari").value.trim().toUpperCase();
  const [uk, un] = $("fUnit").value.split("|");
  tapisan = semua.filter(p =>
    (!k || p.kelas === k) &&
    (!s || (s === "sudah") === !!p.m) &&
    (!un || (p.m && p.m.pilihan[uk][0] === un)) &&
    (!q || p.nama.toUpperCase().includes(q)));
  $("jumlah").textContent = tapisan.length + " pelajar dipaparkan";
  $("jadual").innerHTML = "<thead><tr><th>Kelas</th><th>Nama</th><th>Jantina</th>" +
    D.kategori.map(x => `<th>${esc(x.tajuk)}</th>`).join("") + "</tr></thead><tbody>" +
    tapisan.map(p => `<tr><td>${esc(p.kelas)}</td><td>${esc(p.nama)}</td><td>${esc(p.jantina)}</td>` +
      (p.m
        ? D.kategori.map(x => `<td><ol>${p.m.pilihan[x.kunci].map(u => `<li>${esc(u)}</li>`).join("")}</ol></td>`).join("")
        : `<td colspan="3" class="belum">Belum memohon</td>`) + "</tr>").join("") + "</tbody>";
}

function muatTurunCsv() {
  const sel = v => {
    let s = String(v == null ? "" : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const tajuk = ["ID Pemohonan", "Kelas", "Nama Pelajar", "Jantina", "Status"];
  D.kategori.forEach(k => [1, 2, 3].forEach(n => tajuk.push(`Pilihan ${n} ${k.tajuk}`)));
  const baris = tapisan.map(p => [p.m ? p.m.id : "", p.kelas, p.nama, p.jantina, p.m ? "Sudah" : "Belum",
    ...D.kategori.flatMap(k => p.m ? p.m.pilihan[k.kunci] : ["", "", ""])]);
  const csv = "\ufeff" + [tajuk, ...baris].map(r => r.map(sel).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "permohonan-kokurikulum-2027.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

$("login").onsubmit = e => {
  e.preventDefault();
  jalan(async () => {
    simpanToken((await api("login", { kataLaluan: $("kata").value })).token);
    $("kata").value = "";
    await muat();
  });
};
$("btnKunci").onclick = () => {
  const kunci = !D.dikunci;
  if (!confirm(kunci ? "Kunci permohonan? Pelajar tidak lagi boleh memohon atau mengubah pilihan."
                     : "Buka semula permohonan?")) return;
  jalan(async () => {
    D.dikunci = (await api("kunci", { token, dikunci: kunci })).dikunci;
    lukis();
  });
};
$("btnSegar").onclick = () => jalan(muat);
$("btnKeluar").onclick = keluar;
$("btnCsv").onclick = muatTurunCsv;
$("btnCetak").onclick = () => print();
$("tabKat").onclick = e => { if (e.target.dataset.k) { katAktif = e.target.dataset.k; lukisPermintaan(); } };
["fKelas", "fStatus", "fUnit"].forEach(i => $(i).onchange = lukisJadual);
$("fCari").oninput = lukisJadual;

if (token) jalan(muat);
