<#
  empaquetar.ps1 — Genera el ZIP de entrega (pendrive.zip) solo con lo que
  necesita el juego: index.html, css\, js\ y videos\.
  Antes comprueba que están los 9 vídeos con el nombre correcto.

  USO (desde la carpeta del proyecto):
     powershell -ExecutionPolicy Bypass -File herramientas\empaquetar.ps1
#>
$ErrorActionPreference = "Stop"
$raiz = Split-Path $PSScriptRoot -Parent
Set-Location $raiz

$videos = @("clip1","clip2","clip3","clip4","final1","final2","final3","final4","final5") |
          ForEach-Object { "videos\$_.mp4" }
$faltan = $videos | Where-Object { -not (Test-Path $_) }
if ($faltan) {
    Write-Host "Faltan vídeos:" -ForegroundColor Red
    $faltan | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
    $r = Read-Host "¿Empaquetar igualmente? (s/N)"
    if ($r -ne "s") { exit 1 }
}

$temporal = Join-Path $env:TEMP "pendrive_entrega"
if (Test-Path $temporal) { Remove-Item $temporal -Recurse -Force }
$destino = Join-Path $temporal "pendrive"
New-Item -ItemType Directory -Force $destino | Out-Null

Copy-Item index.html $destino
if (Test-Path repositorio.txt) { Copy-Item repositorio.txt $destino }
Copy-Item css  (Join-Path $destino "css")  -Recurse
Copy-Item js   (Join-Path $destino "js")   -Recurse
New-Item -ItemType Directory -Force (Join-Path $destino "videos") | Out-Null
if (Test-Path videos) { Get-ChildItem videos -Filter *.mp4 | Copy-Item -Destination (Join-Path $destino "videos") }

$zip = Join-Path $raiz "pendrive.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
# Se crea entrada a entrada (y no con Compress-Archive) para que las rutas
# internas usen "/" y el ZIP se abra bien también en macOS y Linux.
# Los .mp4 ya están comprimidos: se guardan sin volver a comprimir.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$flujo = [IO.File]::Open($zip, [IO.FileMode]::Create)
$archivo = New-Object IO.Compression.ZipArchive($flujo, [IO.Compression.ZipArchiveMode]::Create)
Get-ChildItem $destino -Recurse -File | ForEach-Object {
    $relativa = $_.FullName.Substring($_.FullName.LastIndexOf("\pendrive\") + 1) -replace "\\", "/"
    $nivel = if ($_.Extension -eq ".mp4") { "NoCompression" } else { "Optimal" }
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archivo, $_.FullName, $relativa, $nivel)
}
$archivo.Dispose()
$flujo.Dispose()
Remove-Item $temporal -Recurse -Force

$mb = (Get-Item $zip).Length / 1MB
Write-Host ("Creado {0} ({1:N1} MB)" -f $zip, $mb) -ForegroundColor Green
