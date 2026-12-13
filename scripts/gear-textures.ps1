param([Parameter(Mandatory)] [string]$GearDirectory, [Parameter(Mandatory)] [string]$Content)
$ErrorActionPreference = 'Stop'
$fna = Resolve-Path "$PSScriptRoot/../reference/game-files/export-work/run/Libraries/FNA/1.0.0/FNA.dll"
$decoder = [Reflection.Assembly]::LoadFrom($fna).GetType('Microsoft.Xna.Framework.Content.LzxDecoder')
$gear = Get-Content -LiteralPath (Join-Path $GearDirectory 'gear.json') -Raw | ConvertFrom-Json
$loader = [Reflection.Assembly]::LoadFrom((Resolve-Path "$PSScriptRoot/../reference/game-files/export-work/run/tModLoader.dll"))
foreach ($item in $gear.gear) {
    if ($item.texture -match '^ModLoader/(Patreon\.[\w]+)$') {
        $stream = $loader.GetManifestResourceStream("Terraria.ModLoader.Default.$($Matches[1]).png")
        if (!$stream) { throw $item.texture }
        $file = [IO.File]::Create((Join-Path $GearDirectory "$($item.type).png"))
        try { $stream.CopyTo($file) } finally { $stream.Dispose(); $file.Dispose() }
        continue
    }
    if ($item.texture -notmatch '^Terraria/Images/Item_([0-9]+)$') { continue }
    $path = Join-Path $Content "Images/Item_$($Matches[1]).xnb"
    $bytes = [IO.File]::ReadAllBytes($path)
    $inputStream = [IO.MemoryStream]::new($bytes)
    $texture = [IO.MemoryStream]::new()
    if ($bytes[5] -eq 128) {
        $lz = [Activator]::CreateInstance($decoder, @(16))
        $p = 14
        while ($p + 4 -lt $bytes.Length) {
            $size = 32768
            if ($bytes[$p] -eq 255) {
                $size = 256 * $bytes[$p+1] + $bytes[$p+2]
                $p += 3
            }
            $block = 256 * $bytes[$p] + $bytes[$p+1]
            $p += 2
            $inputStream.Position = $p
            if (!$block) { break }
            if ($lz.Decompress($inputStream, $block, $texture, $size) -ne 0) { throw $path }
            $p += $block
        }
        $texture.Position = 0
    } elseif ($bytes[5] -eq 0) {
        $texture = $inputStream
        $texture.Position = 10
    } else { throw $path }
    $reader = [IO.BinaryReader]::new($texture)
    if ($reader.ReadByte() -ne 1 -or $reader.ReadString() -notmatch 'Texture2DReader') { throw $path }
    $texture.Position += 6
    if ($reader.ReadInt32() -ne 0) { throw $path }
    $w = $reader.ReadInt32()
    $h = $reader.ReadInt32()
    $null = $reader.ReadInt32()
    if ($reader.ReadInt32() -ne 4*$w*$h) { throw $path }
    $out = [IO.BinaryWriter]::new([IO.File]::Create((Join-Path $GearDirectory "$($item.type).rawimg")))
    try {
        $out.Write([int]1)
        $out.Write($w)
        $out.Write($h)
        $out.Write($reader.ReadBytes(4*$w*$h))
    } finally { $out.Dispose(); $reader.Dispose(); $inputStream.Dispose() }
}
