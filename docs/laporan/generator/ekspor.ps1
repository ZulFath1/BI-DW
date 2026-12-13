# Ekspor lewat Microsoft Office (COM):
#   ekspor.ps1 -Mode png  -Masuk diagram.pptx -Keluar <folder>   -> slide1.png, slide2.png ...
#   ekspor.ps1 -Mode pdf  -Masuk deck.pptx    -Keluar deck.pdf
#   ekspor.ps1 -Mode docx -Masuk laporan.docx -Keluar laporan.pdf  (perbarui semua daftar isi/tabel/gambar, simpan, lalu PDF)
param([string]$Mode, [string]$Masuk, [string]$Keluar)
$ErrorActionPreference = "Stop"
$Masuk = (Resolve-Path $Masuk).Path
if ($Mode -eq "docx") {
  $w = New-Object -ComObject Word.Application
  $w.Visible = $false; $w.DisplayAlerts = 0
  try {
    $d = $w.Documents.Open($Masuk, $false, $false)
    $d.Fields.Update() | Out-Null
    foreach ($t in $d.TablesOfContents) { $t.Update() | Out-Null }
    $d.Fields.Update() | Out-Null
    foreach ($t in $d.TablesOfContents) { $t.UpdatePageNumbers() | Out-Null }
    $d.Save()
    $d.ExportAsFixedFormat($Keluar, 17)
    "halaman: " + $d.ComputeStatistics(2)
    $d.Close($false)
  } finally { $w.Quit() }
} else {
  $p = New-Object -ComObject PowerPoint.Application
  try {
    $d = $p.Presentations.Open($Masuk, $true, $false, $false)
    if ($Mode -eq "png") {
      New-Item -ItemType Directory -Force $Keluar | Out-Null
      $i = 1; foreach ($sl in $d.Slides) { $sl.Export((Join-Path $Keluar "slide$i.png"), "PNG", 3200, 1800); $i++ }
      "png: " + ($i - 1)
    } else { $d.SaveAs($Keluar, 32); "pdf: " + $d.Slides.Count + " slide" }
    $d.Close()
  } finally { $p.Quit() }
}
