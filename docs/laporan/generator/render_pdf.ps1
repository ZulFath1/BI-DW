# Render halaman PDF ke PNG dengan Windows.Data.Pdf (bawaan Windows 10/11), tanpa instalasi tambahan.
#   render_pdf.ps1 -Pdf laporan.pdf -Keluar folder [-Dari 1] [-Sampai 0] [-Lebar 1200]
param([string]$Pdf, [string]$Keluar, [int]$Dari = 1, [int]$Sampai = 0, [int]$Lebar = 1200)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
function Tunggu($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(); $task.Result }
function TungguAksi($op) { $task = $asTaskAction.Invoke($null, @($op)); $task.Wait() }
$file = Tunggu ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Pdf).Path)) ([Windows.Storage.StorageFile])
$doc = Tunggu ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
New-Item -ItemType Directory -Force $Keluar | Out-Null
$akhir = if ($Sampai -gt 0) { [Math]::Min($Sampai, $doc.PageCount) } else { $doc.PageCount }
"halaman total: " + $doc.PageCount
for ($i = $Dari; $i -le $akhir; $i++) {
  $page = $doc.GetPage($i - 1)
  $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opt.DestinationWidth = $Lebar
  $mem = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  TungguAksi ($page.RenderToStreamAsync($mem, $opt))
  $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($mem.GetInputStreamAt(0))
  $fs = [System.IO.File]::Create((Join-Path $Keluar ("hal{0:D3}.png" -f $i)))
  $net.CopyTo($fs); $fs.Close(); $net.Close(); $page.Dispose()
}
"dirender: $Dari sampai $akhir"
