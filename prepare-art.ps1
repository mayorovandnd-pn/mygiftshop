$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$art=Join-Path $PSScriptRoot 'art'
New-Item -ItemType Directory -Path $art -Force | Out-Null
$downloads='C:/Users/HONOR/Downloads'
$encoder=Join-Path $PSScriptRoot '../webp-tools/libwebp-1.6.0-windows-x64/bin/cwebp.exe'
$customers=@(
    @{Id='yellow'; File='Кукла в жёлтом сарафане с ромашкой-2.png'},
    @{Id='wave'; File='Весёлый мальчик с рюкзаком.png'},
    @{Id='blue'; File='Милая девочка в голубом сарафане-3.png'},
    @{Id='pink'; File='Милая девочка с рюкзаком в стиле пластилина-1.png'},
    @{Id='football'; Box=@(218,0,320,514)},
    @{Id='reader'; Box=@(606,0,341,514)},
    @{Id='camera'; Box=@(1010,0,330,514)},
    @{Id='skater'; Box=@(218,514,320,510)},
    @{Id='baker'; Box=@(607,514,342,510)},
    @{Id='explorer'; Box=@(1009,514,330,510)}
)

function Export-Customer($Bitmap,$Bounds,$Id) {
    $region=$Bitmap.Clone($Bounds,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $locked=$region.LockBits([Drawing.Rectangle]::new(0,0,$region.Width,$region.Height),
        [Drawing.Imaging.ImageLockMode]::ReadWrite,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $bytes=[byte[]]::new($locked.Stride*$region.Height)
    $left=$region.Width; $top=$region.Height; $right=0; $bottom=0
    try {
        [Runtime.InteropServices.Marshal]::Copy($locked.Scan0,$bytes,0,$bytes.Length)
        for($y=0;$y -lt $region.Height;$y++) {
            for($x=0;$x -lt $region.Width;$x++) {
                $index=$y*$locked.Stride+$x*4+3
                $alpha=$bytes[$index]
                if($alpha -lt 36){$bytes[$index]=0}
                if($alpha -lt 188){continue}
                $left=[Math]::Min($left,$x); $right=[Math]::Max($right,$x)
                $top=[Math]::Min($top,$y); $bottom=[Math]::Max($bottom,$y)
            }
        }
        [Runtime.InteropServices.Marshal]::Copy($bytes,0,$locked.Scan0,$bytes.Length)
    } finally {$region.UnlockBits($locked)}
    $crop=[Drawing.Rectangle]::FromLTRB([Math]::Max(0,$left-5),[Math]::Max(0,$top-5),
        [Math]::Min($region.Width,$right+6),[Math]::Min($region.Height,$bottom+6))
    $scale=550.0/$crop.Height
    $sprite=[Drawing.Bitmap]::new([int]($crop.Width*$scale),550,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $draw=[Drawing.Graphics]::FromImage($sprite)
    $temporary=Join-Path $art ($Id+'.png')
    try {
        $draw.CompositingMode=[Drawing.Drawing2D.CompositingMode]::SourceCopy
        $draw.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $draw.DrawImage($region,[Drawing.Rectangle]::new(0,0,$sprite.Width,$sprite.Height),$crop,[Drawing.GraphicsUnit]::Pixel)
        $sprite.Save($temporary,[Drawing.Imaging.ImageFormat]::Png)
        & $encoder -quiet -q 89 -alpha_q 97 $temporary -o (Join-Path $art ($Id+'.webp'))
        if($LASTEXITCODE -ne 0){throw ('Could not encode '+$Id)}
    } finally {$draw.Dispose();$sprite.Dispose();$region.Dispose()}
}

$sheet=[Drawing.Bitmap]::FromFile((Join-Path $downloads '8a633711-ccfc-4e1a-86cf-8075a7807952.png'))
try {
    foreach($customer in $customers) {
        if($customer.File) {
            $image=[Drawing.Bitmap]::FromFile((Join-Path $downloads $customer.File))
            try {Export-Customer $image ([Drawing.Rectangle]::new(0,0,$image.Width,$image.Height)) $customer.Id}
            finally {$image.Dispose()}
        } else {
            Export-Customer $sheet ([Drawing.Rectangle]::new($customer.Box[0],$customer.Box[1],$customer.Box[2],$customer.Box[3])) $customer.Id
        }
    }
} finally {$sheet.Dispose()}

$packaging=Join-Path $PSScriptRoot '../mymum_assets_inspect/packaging'
$dyes=@{pink='#ed86a2'; blue='#6a9bd8'; yellow='#e5b23e'; green='#81af66'; purple='#a987c3'; red='#d45e5f'}
foreach($id in $dyes.Keys){
    $sprite=[Drawing.Bitmap]::FromFile((Join-Path $packaging 'closed_gift_box.png'))
    $tint=[Drawing.ColorTranslator]::FromHtml($dyes[$id])
    try {
        for($y=0;$y -lt $sprite.Height;$y++) {
            for($x=0;$x -lt $sprite.Width;$x++) {
                $p=$sprite.GetPixel($x,$y)
                if($p.A -eq 0){continue}
                $shade=($p.R*.23+$p.G*.62+$p.B*.15)/202.0
                $sprite.SetPixel($x,$y,[Drawing.Color]::FromArgb($p.A,
                    [int][Math]::Min(255,$tint.R*$shade),[int][Math]::Min(255,$tint.G*$shade),[int][Math]::Min(255,$tint.B*$shade)))
            }
        }
        $sprite.Save((Join-Path $art ('box-'+$id+'.png')),[Drawing.Imaging.ImageFormat]::Png)
    } finally {$sprite.Dispose()}
}
