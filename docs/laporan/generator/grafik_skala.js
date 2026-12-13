// Grafik lampiran 10 (SVG -> HTML) dari skala_data.json hasil skala_dari_bukti.js (angka dari bukti 31, 32, 33).
// node grafik_skala.js <skala_data.json> <folder_keluar>  -> grafik_durasi.html, grafik_memori.html (dirender ke PNG
// dengan tests/render_lampiran_png.py). Tidak ada angka yang diketik tangan.
const fs = require("fs");
const path = require("path");
const X = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const OUT = process.argv[3];
const UK = [["x1", "Data asli (×1)"], ["x10", "Sintetis ×10"], ["x50", "Sintetis ×50"]];
const WARNA = { x1: "#A8C8F0", x10: "#3F7FD0", x50: "#173F75" }; // satu hue, terang -> gelap = ukuran data
const TEKS = "#222", ABU = "#666", GRID = "#e3e3e3";
const id = (v, d = 0) => Number(v).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });

function grafik({ judul, sub, kategori, nilai, satuan, log, file }) {
  const W = 1100, kiri = 190, kanan = 90, atas = 96, barH = 13, gapBar = 2, gapGrup = 16;
  const grupH = UK.length * (barH + gapBar) + gapGrup;
  const H = atas + kategori.length * grupH + 50;
  const maks = Math.max(...kategori.flatMap(k => UK.map(([u]) => nilai(k, u) || 0)));
  const lebarPlot = W - kiri - kanan;
  const sx = log ? (v) => lebarPlot * Math.log10(Math.max(v, 1)) / Math.log10(maks * 1.15) : (v) => lebarPlot * v / (maks * 1.12);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Liberation Sans, Arial, sans-serif">`;
  s += `<rect width="${W}" height="${H}" fill="#fff"/>`;
  s += `<text x="20" y="30" font-size="19" font-weight="bold" fill="${TEKS}">${judul}</text>`;
  s += `<text x="20" y="52" font-size="13" fill="${ABU}">${sub}</text>`;
  UK.forEach(([u, nama], i) => {
    const x = kiri + i * 170;
    s += `<rect x="${x}" y="66" width="14" height="14" rx="3" fill="${WARNA[u]}"/><text x="${x + 20}" y="78" font-size="13" fill="${TEKS}">${nama}</text>`;
  });
  const tick = log ? [1, 10, 100, 1000, 10000].filter(t => t <= maks * 1.15) : (() => {
    const step = Math.pow(10, Math.floor(Math.log10(maks))) / (maks / Math.pow(10, Math.floor(Math.log10(maks))) < 3 ? 2 : 1);
    const a = []; for (let t = 0; t <= maks * 1.12; t += step) a.push(t); return a; })();
  const bawah = H - 40;
  tick.forEach(t => {
    const x = kiri + sx(t);
    s += `<line x1="${x}" y1="${atas - 6}" x2="${x}" y2="${bawah}" stroke="${GRID}"/>`;
    s += `<text x="${x}" y="${bawah + 16}" font-size="12" fill="${ABU}" text-anchor="middle">${id(t)}</text>`;
  });
  s += `<text x="${kiri + lebarPlot / 2}" y="${bawah + 34}" font-size="12" fill="${ABU}" text-anchor="middle">${satuan}</text>`;
  kategori.forEach((k, gi) => {
    const y0 = atas + gi * grupH;
    s += `<text x="${kiri - 10}" y="${y0 + (UK.length * (barH + gapBar)) / 2 + 4}" font-size="13" fill="${TEKS}" text-anchor="end">${k.label}</text>`;
    UK.forEach(([u], i) => {
      const v = nilai(k, u);
      if (v == null) return;
      const y = y0 + i * (barH + gapBar), w = Math.max(sx(v), 2);
      s += `<path d="M${kiri},${y} h${w - 4} a4,4 0 0 1 4,4 v${barH - 8} a4,4 0 0 1 -4,4 h-${w - 4} z" fill="${WARNA[u]}"/>`;
      s += `<text x="${kiri + w + 5}" y="${y + barH - 2}" font-size="11.5" fill="${TEKS}">${id(v, k.d || 0)}</text>`;
    });
  });
  s += `<line x1="${kiri}" y1="${atas - 6}" x2="${kiri}" y2="${bawah}" stroke="#999"/></svg>`;
  fs.writeFileSync(path.join(OUT, file), `<html><body style="margin:0">${s}</body></html>`);
  console.log("ditulis", file);
}

const TASK = [["staging_laporan", "staging_laporan"], ["staging_pdf", "staging_pdf"], ["transform", "transform"],
  ["load_dw", "load_dw"], ["build_mart", "build_mart"], ["train_ml", "train_ml"]];
const dur = (u, t) => (X[u].task[t] || {}).detik;
grafik({
  judul: "Durasi pipeline dan task utama menurut ukuran data",
  sub: `Baris fakta: ${id(X.x1.baris_fakta)} / ${id(X.x10.baris_fakta)} / ${id(X.x50.baris_fakta)}. Sumbu detik berskala logaritmik. Sumber: docs/bukti/31, 32, 33.`,
  kategori: [{ key: "total", label: "Total satu run" }].concat(TASK.map(([t, l]) => ({ key: t, label: l, d: 1 }))),
  nilai: (k, u) => k.key === "total" ? X[u].total_detik : dur(u, k.key),
  satuan: "detik (skala log)", log: true, file: "grafik_durasi.html",
});
const WADAH = ["airflow-scheduler", "postgres", "airflow-apiserver", "airflow-dag-processor", "datalake", "dashboard"];
grafik({
  judul: "Memori puncak setiap container menurut ukuran data",
  sub: "Diukur dengan docker stats setiap tiga detik selama run. Batas memori Docker 15,5 GiB. Sumber: docs/bukti/31, 32, 33.",
  kategori: WADAH.map(w => ({ key: w, label: w })),
  nilai: (k, u) => (X[u].memori[k.key] || {}).mib,
  satuan: "MiB", log: false, file: "grafik_memori.html",
});
