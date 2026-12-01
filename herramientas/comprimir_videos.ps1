<#
  comprimir_videos.ps1 — Recomprime los clips en bruto a H.264/AAC (MP4) y
  saca las cifras para la Tabla 2 de la memoria (antes / después).

  REQUISITO: FFmpeg instalado (incluye ffprobe).
     winget install Gyan.FFmpeg
  Si está instalado con winget pero la terminal aún no lo encuentra, el
  script lo busca solo en la carpeta de paquetes de winget.

  USO (desde la carpeta del proyecto):
     powershell -ExecutionPolicy Bypass -File herramientas\comprimir_videos.ps1
     powershell -ExecutionPolicy Bypass -File herramientas\comprimir_videos.ps1 -Crf 26
     powershell -ExecutionPolicy Bypass -File herramientas\comprimir_videos.ps1 -Solo final1,final2

  ENTRADA:  carpeta "brutos\" con los vídeos renombrados como
            clip1..clip4 y final1..final5 (cualquier extensión: .mov, .mp4...)
  SALIDA:   videos\clip1.mp4 ... videos\final5.mp4
            herramientas\resultados_compresion.csv  (datos para la memoria)

  Por defecto vuelve a comprimir todos los brutos que encuentre (así la
  tabla de resultados sale completa). Con -Solo se limita a esos clips.
#>
param(
    [string]$Entrada  = "brutos",
    [string]$Salida   = "videos",
    [int]$Crf         = 23,
    [string]$Preset   = "slow",
    [int]$Alto        = 720,      # altura máxima (nunca se amplía)
    [int]$Fps         = 30,       # fotogramas por segundo máximos
    [string[]]$Solo   = @()
)

$ErrorActionPreference = "Stop"
$nombres = @("clip1","clip2","clip3","clip4","final1","final2","final3","final4","final5")
if ($Solo.Count -gt 0) { $nombres = $nombres | Where-Object { $Solo -contains $_ } }

# --- Localizar FFmpeg (PATH o carpeta de winget) ---------------------------
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    $winget = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"
    $bin = Get-ChildItem $winget -Directory -Filter "Gyan.FFmpeg*" -ErrorAction SilentlyContinue |
           ForEach-Object { Get-ChildItem $_.FullName -Recurse -Filter ffmpeg.exe -ErrorAction SilentlyContinue } |
           Select-Object -First 1
    if ($bin) { $env:Path = "$($bin.DirectoryName);$env:Path" }
}
foreach ($exe in @("ffmpeg","ffprobe")) {
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) {
        Write-Host "No se encuentra $exe. Instálalo con: winget install Gyan.FFmpeg" -ForegroundColor Red
        exit 1
    }
}
if (-not (Test-Path $Entrada)) { Write-Host "No existe la carpeta '$Entrada'." -ForegroundColor Red; exit 1 }
New-Item -ItemType Directory -Force $Salida | Out-Null

$ci = [Globalization.CultureInfo]::InvariantCulture

function Get-InfoVideo([string]$ruta) {
    # Se leen por nombre ("clave=valor"): ffprobe no respeta el orden pedido.
    $fmt = @{}
    (& ffprobe -v error -show_entries format=bit_rate,duration -of default=nw=1 "$ruta") | ForEach-Object {
        $kv = $_ -split "=", 2
        if ($kv.Count -eq 2) { $fmt[$kv[0].Trim()] = $kv[1].Trim() }
    }
    $vid = (& ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,profile,width,height,r_frame_rate -of csv=p=0 "$ruta") -split ","
    $fr = $vid[4] -split "/"
    [pscustomobject]@{
        Bytes    = (Get-Item $ruta).Length
        Duracion = [double]::Parse($fmt["duration"], $ci)
        Bitrate  = [double]::Parse($fmt["bit_rate"], $ci)
        Codec    = "$($vid[0]) $($vid[1])"
        Ancho    = [int]$vid[2]
        Alto     = [int]$vid[3]
        Fps      = [math]::Round([double]::Parse($fr[0], $ci) / [double]::Parse($fr[1], $ci), 2)
    }
}

$filas = @()
foreach ($n in $nombres) {
    $origen = Get-ChildItem -Path $Entrada -File | Where-Object { $_.BaseName -eq $n } | Select-Object -First 1
    if (-not $origen) { Write-Host "[falta] $n (no hay $Entrada\$n.*)" -ForegroundColor Yellow; continue }

    $a = Get-InfoVideo $origen.FullName
    $destino = Join-Path $Salida "$n.mp4"
    Write-Host "[comprimiendo] $($origen.Name) ($($a.Ancho)x$($a.Alto) @ $($a.Fps) fps) -> $destino" -ForegroundColor Cyan

    # Filtros de vídeo:
    #  - fps:   solo si el original tiene más fotogramas de los necesarios (60 -> 30).
    #  - scale: solo reduce; si el original ya es más pequeño que $Alto, se queda igual.
    $filtros = @()
    if ($a.Fps -gt ($Fps + 1)) { $filtros += "fps=$Fps" }
    if ($a.Alto -gt $Alto)     { $filtros += "scale=-2:$Alto" }
    $argsVideo = @()
    if ($filtros.Count -gt 0) { $argsVideo = @("-vf", ($filtros -join ",")) }

    # -pix_fmt yuv420p: los móviles graban a veces en 10 bits (HDR); los navegadores
    #                   solo reproducen H.264 de 8 bits, así que se fuerza.
    # -b:a 96k:          el audio original de los clips ronda los 64 kbps; codificarlo a
    #                   más no añade calidad, solo tamaño.
    # loudnorm:          iguala el volumen de todos los clips (-16 LUFS).
    # +faststart:        mueve el índice (moov) al principio para empezar antes.
    & ffmpeg -hide_banner -loglevel error -y -i $origen.FullName `
        -c:v libx264 -crf $Crf -preset $Preset -profile:v high -pix_fmt yuv420p @argsVideo `
        -c:a aac -b:a 96k -ac 2 -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 `
        -movflags +faststart $destino
    if ($LASTEXITCODE -ne 0) { Write-Host "Error al comprimir $n" -ForegroundColor Red; continue }

    $d = Get-InfoVideo $destino
    $filas += [pscustomobject]@{
        Clip          = $n
        Duracion_s    = [math]::Round($a.Duracion, 1)
        Antes_KB      = [math]::Round($a.Bytes / 1KB)
        Despues_KB    = [math]::Round($d.Bytes / 1KB)
        Reduccion_pct = [math]::Round(100 * (1 - $d.Bytes / $a.Bytes), 1)
        Antes_Mbps    = [math]::Round($a.Bitrate / 1e6, 2)
        Despues_Mbps  = [math]::Round($d.Bitrate / 1e6, 2)
        Antes         = "$($a.Codec) $($a.Ancho)x$($a.Alto) $($a.Fps)fps"
        Despues       = "$($d.Codec) $($d.Ancho)x$($d.Alto) $($d.Fps)fps"
    }
}

if ($filas.Count -eq 0) { Write-Host "No se ha comprimido ningún clip." -ForegroundColor Yellow; exit 0 }

$filas | Format-Table -AutoSize
$csv = Join-Path $PSScriptRoot "resultados_compresion.csv"
$filas | Export-Csv -Path $csv -NoTypeInformation -Encoding UTF8 -Delimiter ";"

# Totales para la Tabla 2 de la memoria
$antes   = ($filas | Measure-Object Antes_KB -Sum).Sum / 1024
$despues = ($filas | Measure-Object Despues_KB -Sum).Sum / 1024
$durTot  = ($filas | Measure-Object Duracion_s -Sum).Sum
$brA = ($filas | ForEach-Object { $_.Antes_Mbps * $_.Duracion_s }   | Measure-Object -Sum).Sum / $durTot
$brD = ($filas | ForEach-Object { $_.Despues_Mbps * $_.Duracion_s } | Measure-Object -Sum).Sum / $durTot
$faltan = @("clip1","clip2","clip3","clip4","final1","final2","final3","final4","final5") |
          Where-Object { -not (Test-Path (Join-Path $Salida "$_.mp4")) }

Write-Host ""
Write-Host "==================== DATOS PARA LA TABLA 2 ====================" -ForegroundColor Green
Write-Host ("Clips procesados:        {0} de 9" -f $filas.Count)
Write-Host ("Duración total:          {0:N1} s" -f $durTot)
Write-Host ("Tamaño total:            {0:N2} MB  ->  {1:N2} MB  (-{2:N1} %)" -f $antes, $despues, (100 * (1 - $despues / $antes)))
Write-Host ("Bitrate medio (total):   {0:N2} Mbps ->  {1:N2} Mbps" -f $brA, $brD)
Write-Host ("Original:                {0}" -f (($filas.Antes   | ForEach-Object { $_ -replace '\s\S+fps$','' } | Select-Object -Unique) -join ", "))
Write-Host ("Comprimido:              {0}" -f (($filas.Despues | ForEach-Object { $_ -replace '\s\S+fps$','' } | Select-Object -Unique) -join ", "))
if ($faltan) { Write-Host ("Faltan en videos\:       {0}" -f ($faltan -join ", ")) -ForegroundColor Yellow }
Write-Host "Detalle por clip guardado en $csv"
