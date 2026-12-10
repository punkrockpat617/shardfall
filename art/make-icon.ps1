# Renders public/icon.svg's artwork full-bleed at 512x512.
#
# The SVG uses a rounded rect (rx=96), which leaves transparent corners. Play
# wants a square, fully opaque 512x512 icon, and a maskable PWA icon must be
# edge-to-edge, so both are rendered here with the same geometry but no corner
# rounding. Mirrors icon.svg; keep the two in sync if the mark changes.
param(
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$Size = 512,
  [double]$ArtScale = 1.0
)

Add-Type -AssemblyName System.Drawing

$bmp = New-Object System.Drawing.Bitmap $Size, $Size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
$g.Clear([System.Drawing.Color]::FromArgb(255, 5, 7, 15))

$s = $Size / 512.0
$cx = 256.0 * $s
$cy = 194.0 * $s
$rMax = 358.0 * $s

# radial gradient: center 50% / 38%, radius 70% of 512. Nested discs keep it
# smooth without depending on PathGradientBrush's clipping quirks.
$inner = @(0x12, 0x23, 0x3f)
$outer = @(0x05, 0x07, 0x0f)
for ($i = [int][Math]::Ceiling($rMax); $i -ge 0; $i--) {
  $t = $i / $rMax
  $col = [System.Drawing.Color]::FromArgb(255,
    [int][Math]::Round($inner[0] + ($outer[0] - $inner[0]) * $t),
    [int][Math]::Round($inner[1] + ($outer[1] - $inner[1]) * $t),
    [int][Math]::Round($inner[2] + ($outer[2] - $inner[2]) * $t))
  $brush = New-Object System.Drawing.SolidBrush $col
  $d = 2 * $i
  $g.FillEllipse($brush, [single]($cx - $i), [single]($cy - $i), [single]$d, [single]$d)
  $brush.Dispose()
}

# rings: #2ee6ff at 35% opacity, 3px wide at 512
$ringColor = [System.Drawing.Color]::FromArgb(89, 0x2e, 0xe6, 0xff)
$ringPen = New-Object System.Drawing.Pen $ringColor, ([single](3 * $s))
foreach ($rad in @(150, 104)) {
  $r = $rad * $s * $ArtScale
  $g.DrawEllipse($ringPen, [single]($cx - $r), [single]($cy - $r), [single](2 * $r), [single](2 * $r))
}
$ringPen.Dispose()

# shard: M256 78 L322 236 L256 434 L190 236 Z
$xScale = $s * $ArtScale
$pts = @(
  @(256, 78), @(322, 236), @(256, 434), @(190, 236)
) | ForEach-Object {
  $x = 256 + ($_[0] - 256) * $ArtScale
  $y = 236 + ($_[1] - 236) * $ArtScale
  New-Object System.Drawing.PointF ([single]($x * $s)), ([single]($y * $s))
}
$shape = New-Object System.Drawing.Drawing2D.GraphicsPath
$shape.AddPolygon([System.Drawing.PointF[]]$pts)

$top = [System.Drawing.Color]::FromArgb(255, 0xb9, 0xfb, 0xff)
$mid = [System.Drawing.Color]::FromArgb(255, 0x2e, 0xe6, 0xff)
$bot = [System.Drawing.Color]::FromArgb(255, 0x1a, 0x6f, 0x9e)

$yTop = (236 - 158 * $ArtScale) * $s
$yBot = (236 + 198 * $ArtScale) * $s
$rect = New-Object System.Drawing.RectangleF ([single]0), ([single]$yTop), ([single]$Size), ([single]($yBot - $yTop))
$shardBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $top, $bot, ([single]90)
$blend = New-Object System.Drawing.Drawing2D.ColorBlend 3
$blend.Colors = @($top, $mid, $bot)
$blend.Positions = [single[]]@(0.0, 0.55, 1.0)
$shardBrush.InterpolationColors = $blend
$shardBrush.WrapMode = [System.Drawing.Drawing2D.WrapMode]::TileFlipXY
$g.FillPath($shardBrush, $shape)
$shardBrush.Dispose()

# highlight down the middle of the shard
$lx = 256.0 * $s
$linePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(178, 0xe9, 0xfe, 0xff)), ([single](4 * $s))
$g.DrawLine($linePen, [single]$lx, [single]$yTop, [single]$lx, [single]$yBot)
$linePen.Dispose()

$g.Dispose()
$shape.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

"wrote {0} ({1:N0} KB)" -f (Split-Path $Out -Leaf), ((Get-Item $Out).Length / 1KB)
