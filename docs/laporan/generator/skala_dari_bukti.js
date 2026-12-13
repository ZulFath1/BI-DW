// Membaca berkas bukti uji skala (keluaran tests/uji_skala.sh) -> skala_data.json. Tidak ada angka diketik tangan.
//   node skala_dari_bukti.js <folder_bukti> x1=<berkas> x10=<berkas> x50=<berkas>
const fs = require("fs");
const path = require("path");
const [dir, ...pasangan] = process.argv.slice(2);
const angka = (s) => Number(String(s).replace(/,/g, ""));
const hasil = {};
for (const p of pasangan) {
  const [kunci, berkas] = p.split("=");
  const f = path.join(dir, berkas);
  const r = { berkas, ada: fs.existsSync(f) };
  if (!r.ada) { hasil[kunci] = r; continue; }
  const t = fs.readFileSync(f, "utf8");
  const m = (re) => (t.match(re) || [])[1];
  r.status = m(/status akhir: \S+ (\w+)/) || m(/state=(\w+)/);
  r.berkas_mb = m(/berkas sumber sintetis: ([\d.]+) MB/) ? Number(m(/berkas sumber sintetis: ([\d.]+) MB/)) : null;
  r.baris_fakta = m(/Q01\s+\|\s*t\s*\|.*total (\d+)/) ? angka(m(/Q01\s+\|\s*t\s*\|.*total (\d+)/)) : null;
  r.qg_lulus = (t.match(/^ Q0\d\s+\|\s*t\s/gm) || []).length;
  // durasi per task dari tabel status_run (mulai/selesai UTC)
  r.task = {};
  for (const b of t.matchAll(/^(\S+)\s+(success|failed|skipped|upstream_failed)\s+(\d+)\s+(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\s+(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/gm)) {
    const d = (Date.parse(b[5].replace(" ", "T") + "Z") - Date.parse(b[4].replace(" ", "T") + "Z")) / 1000;
    r.task[b[1].replace("load_staging.", "")] = { state: b[2], percobaan: Number(b[3]), detik: d };
  }
  // format tests/ukur_performa.py: "task  mulai(+detik)  durasi(detik)"
  for (const b of t.matchAll(/^(\S+)\s+([\d.]+)\s+([\d.]+)\s*$/gm)) {
    const k = b[1].replace("load_staging.", "");
    r.task[k] = { state: (r.task[k] || {}).state || "success", percobaan: (r.task[k] || {}).percobaan || 1, detik: Number(b[3]) };
  }
  if (r.baris_fakta == null && /fact_kunjungan_bulanan \(106,020 baris/.test(t)) r.baris_fakta = 106020;
  const run = t.match(/mulai=(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d), selesai=(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/);
  r.total_detik = run ? (Date.parse(run[2].replace(" ", "T") + "Z") - Date.parse(run[1].replace(" ", "T") + "Z")) / 1000
    : (m(/total (\d+) detik/) ? Number(m(/total (\d+) detik/)) : null);
  r.status = r.status || (r.total_detik ? "success" : undefined);
  // ukuran per schema
  r.schema = {};
  for (const b of t.matchAll(/^(stg|curated|dq|dw|mart)\s+(\d+)\s+([\d,]+)\s+([\d.,]+) MB/gm))
    r.schema[b[1]] = { tabel: Number(b[2]), baris: angka(b[3]), mb: Number(b[4].replace(/\./g, "").replace(",", ".")) };
  const db = m(/database DWH total \(termasuk katalog\): ([\d.,]+) MB/);
  r.db_mb = db ? Number(db.replace(/\./g, "").replace(",", ".")) : null;
  const raw = m(/bucket raw\s*:\s*\d+ objek, ([\d.,]+) MB/);
  r.raw_mb = raw ? Number(raw.replace(/\./g, "").replace(",", ".")) : null;
  // memori puncak
  r.memori = {};
  for (const b of t.matchAll(/^(\S+-1)\s+(\d+) MiB\s+(\d+)%/gm)) r.memori[b[1].replace(/-1$/, "")] = { mib: Number(b[2]), cpu: Number(b[3]) };
  r.sampel_memori = m(/(\d+) sampel\)/) ? Number(m(/(\d+) sampel\)/)) : null;
  // latensi query
  r.latensi = {};
  for (const b of t.matchAll(/^(Q\d) .*?\s+([\d.]+) ms\s+\(([\d,]+) baris hasil\)/gm)) r.latensi[b[1]] = { ms: Number(b[2]), baris: angka(b[3]) };
  hasil[kunci] = r;
}
fs.writeFileSync(path.join(__dirname, "skala_data.json"), JSON.stringify(hasil, null, 1));
for (const [k, r] of Object.entries(hasil))
  console.log(k, r.ada ? `${r.status} total=${r.total_detik}s fakta=${r.baris_fakta} db=${r.db_mb}MB task=${Object.keys(r.task).length} memori=${Object.keys(r.memori).length} latensi=${Object.keys(r.latensi).length}` : "tidak ada");
