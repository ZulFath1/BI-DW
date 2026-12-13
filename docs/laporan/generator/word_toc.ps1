# Buka laporan di Word, perbarui 4 daftar (isi, tabel, gambar) saja, simpan, ekspor PDF, ekspor halaman ke PNG lewat PDF tidak tersedia,
# jadi halaman diekspor sebagai gambar memakai Word: simpan juga salinan .pdf. Waktu tiap langkah dicetak.
param([string]$Masuk, [string]$Pdf)
$ErrorActionPreference = "Stop"
$sw = [Diagnostics.Stopwatch]::StartNew()
$w = New-Object -ComObject Word.Application
$w.Visible = $false; $w.DisplayAlerts = 0; $w.ScreenUpdating = $false
try {
  $d = $w.Documents.Open($Masuk, $false, $false, $false)
  "buka: " + [int]$sw.Elapsed.TotalSeconds + " s"
  $d.Repaginate()
  "repaginate: " + [int]$sw.Elapsed.TotalSeconds + " s, halaman " + $d.ComputeStatistics(2)
  # Switch \t "Gaya,level" memakai pemisah daftar regional Windows (Indonesia: titik koma)
  $sep = (Get-Culture).TextInfo.ListSeparator
  "pemisah daftar regional: '$sep'"
  foreach ($fld in $d.Fields) {
    $kode = $fld.Code.Text
    if ($kode -match '\\t "([^"]+),(\d)"') { $fld.Code.Text = $kode -replace '\\t "([^"]+),(\d)"', ('\t "$1' + $sep + '$2"'); "kode: " + $fld.Code.Text }
  }
  $i = 0
  foreach ($t in $d.TablesOfContents) { $t.Update(); $i++; "daftar isi ${i}: " + [int]$sw.Elapsed.TotalSeconds + " s" }
  foreach ($t in $d.TablesOfFigures) { $t.Update(); $i++; "daftar tabel/gambar ${i}: " + $t.Range.Paragraphs.Count + " entri, " + [int]$sw.Elapsed.TotalSeconds + " s" }
  foreach ($t in $d.TablesOfContents) { $t.UpdatePageNumbers() }
  $d.Save()
  "simpan: " + [int]$sw.Elapsed.TotalSeconds + " s"
  $d.ExportAsFixedFormat($Pdf, 17)
  "pdf: " + [int]$sw.Elapsed.TotalSeconds + " s, halaman " + $d.ComputeStatistics(2)
  $d.Close($false)
} finally { $w.Quit() }
