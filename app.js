let data;          // kelas, unit, tetapan
let semasa = null; // { kelas, nama, jantina, permohonan }
let giliran = 0;   // abaikan jawapan lama jika pengguna sudah tukar nama

const kosongkan = () => {
  semasa = null;
  $("ringkasan").hidden = true;
  $("borang").hidden = true;
  mesej("");
};

async function mula() {
  sibuk(true);
  try {
    data = await api("init");
    $("kelas").innerHTML = '<option value="">-- Pilih kelas --</option>' +
      data.kelas.map(k => `<option>${esc(k)}</option>`).join("");
    $("kelas").disabled = false;
    $("ditutup").hidden = !data.dikunci;
  } catch (e) { mesej(e.message); }
  sibuk(false);
}

$("kelas").onchange = async () => {
  kosongkan();
  const n = ++giliran;
  $("nama").disabled = true;
  const kelas = $("kelas").value;
  if (!kelas) { $("nama").innerHTML = '<option value="">Pilih kelas dahulu</option>'; return; }
  $("nama").innerHTML = '<option value="">Memuatkan…</option>';
  try {
    const r = await api("nama", { kelas });
    if (n !== giliran) return;
    $("nama").innerHTML = '<option value="">-- Pilih nama --</option>' +
      r.pelajar.map(p => `<option value="${esc(p.nama)}">${esc(p.nama)}${p.sudah ? " ✓ (sudah memohon)" : ""}</option>`).join("");
    $("nama").disabled = false;
  } catch (e) { mesej(e.message); }
};

$("nama").onchange = () => {
  kosongkan();
  giliran++;
  if ($("nama").value) semak();
};

async function semak() {
  const n = ++giliran;
  const kelas = $("kelas").value, nama = $("nama").value;
  sibuk(true);
  try {
    const r = await api("semak", { kelas, nama });
    if (n === giliran) {
      data.dikunci = r.dikunci;
      $("ditutup").hidden = !r.dikunci;
      semasa = { kelas, nama, jantina: r.jantina, permohonan: r.permohonan };
      if (r.permohonan) paparRingkasan();
      else if (!r.dikunci) paparBorang();
      else mesej("Tiada permohonan direkodkan untuk pelajar ini. Sila hubungi guru kokurikulum.", "amaran");
    }
  } catch (e) { mesej(e.message); }
  sibuk(false);
}

function paparRingkasan() {
  const m = semasa.permohonan;
  $("borang").hidden = true;
  $("ringkasan").hidden = false;
  $("ringkasan").innerHTML = `
    <h2>Permohonan anda</h2>
    <p><b>${esc(semasa.nama)}</b><br>${esc(semasa.kelas)} &middot; No. rujukan ${esc(m.id)}</p>
    ${data.kategori.map(k => `<h3>${esc(k.tajuk)}</h3>
      <ol>${m.pilihan[k.kunci].map(u => `<li>${esc(u || "-")}</li>`).join("")}</ol>`).join("")}
    ${data.dikunci ? '<p class="nota">Permohonan telah dikunci dan tidak boleh diubah.</p>'
      : `<button class="btn utama" id="btnUbah">Ubah pilihan</button>
        <form id="borangKp" hidden>
          <label for="kp">4 digit akhir No. Kad Pengenalan pelajar</label>
          <input id="kp" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required>
          <button class="btn utama">Sahkan</button>
        </form>`}`;
  if (data.dikunci) return;
  $("btnUbah").onclick = () => {
    $("btnUbah").hidden = true;
    $("borangKp").hidden = false;
    $("kp").focus();
  };
  $("borangKp").onsubmit = sahkanKp;
}

async function sahkanKp(ev) {
  ev.preventDefault();
  const sasaran = semasa, kp = $("kp").value;
  mesej("");
  sibuk(true);
  try {
    await api("sahkanKp", { kelas: sasaran.kelas, nama: sasaran.nama, kp });
    if (sasaran === semasa) {
      sasaran.kp = kp;
      paparBorang();
    }
  } catch (e) { mesej(e.message); }
  sibuk(false);
}

function paparBorang() {
  const lama = semasa.permohonan;
  $("ringkasan").hidden = true;
  $("borang").hidden = false;
  $("faham").checked = false;
  $("btnBatal").hidden = !lama;
  $("btnHantar").textContent = lama ? "Simpan Perubahan" : "Hantar Permohonan";
  $("kategori").innerHTML = data.kategori.map(k => {
    const dibenarkan = data.unit[k.kunci].filter(u => !data.hadJantina[u] || data.hadJantina[u] === semasa.jantina);
    return `<fieldset data-k="${k.kunci}"><legend>${esc(k.tajuk)}</legend>` +
      [0, 1, 2].map(i => `<label>Pilihan ${i + 1}
        <select required><option value="">-- Pilih --</option>
        ${dibenarkan.map(u => `<option value="${esc(u)}"${lama && lama.pilihan[k.kunci][i] === u ? " selected" : ""}>${esc(u)}</option>`).join("")}
        </select></label>`).join("") + "</fieldset>";
  }).join("");
  document.querySelectorAll("fieldset").forEach(f => {
    const elak = () => {
      const s = [...f.querySelectorAll("select")];
      s.forEach(x => [...x.options].forEach(o => {
        o.disabled = !!o.value && s.some(y => y !== x && y.value === o.value);
      }));
    };
    f.onchange = elak;
    elak();
  });
}

$("btnBatal").onclick = () => { mesej(""); paparRingkasan(); };

$("borang").onsubmit = async ev => {
  ev.preventDefault();
  const pilihan = {};
  document.querySelectorAll("fieldset").forEach(f => {
    pilihan[f.dataset.k] = [...f.querySelectorAll("select")].map(s => s.value);
  });
  mesej("");
  sibuk(true);
  $("btnHantar").disabled = true;
  const sasaran = semasa;
  try {
    const r = await api("hantar", { kelas: sasaran.kelas, nama: sasaran.nama, kp: sasaran.kp, pilihan });
    sasaran.permohonan = { id: r.id, pilihan };
    const opsyen = $("nama").selectedOptions[0];
    opsyen.textContent = sasaran.nama + " ✓ (sudah memohon)";
    paparRingkasan();
    mesej(r.dikemaskini ? "Perubahan berjaya disimpan." : "Permohonan berjaya dihantar.", "berjaya");
  } catch (e) { mesej(e.message); }
  $("btnHantar").disabled = false;
  sibuk(false);
};

mula();
