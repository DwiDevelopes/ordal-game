# Script to generate pixel art skill icons
Add-Type -AssemblyName System.Drawing

$outputPath = "c:\xampp\htdocs\ordal-games\img\skills"

# Function to create pixel art icon
function Create-PixelIcon {
    param(
        [string]$fileName,
        [int]$size = 48,
        [System.Drawing.Color]$primaryColor,
        [System.Drawing.Color]$secondaryColor,
        [int[,]]$pattern
    )
    
    $bitmap = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([System.Drawing.Color]::Transparent)
    
    $rows = $pattern.GetLength(0)
    $cols = $pattern.GetLength(1)
    $pixelSize = [Math]::Floor($size / [Math]::Max($rows, $cols))
    
    for ($y = 0; $y -lt $rows; $y++) {
        for ($x = 0; $x -lt $cols; $x++) {
            $value = $pattern[$y, $x]
            if ($value -eq 1) {
                $brush = New-Object System.Drawing.SolidBrush($primaryColor)
            } elseif ($value -eq 2) {
                $brush = New-Object System.Drawing.SolidBrush($secondaryColor)
            } else {
                continue
            }
            
            $graphics.FillRectangle($brush, $x * $pixelSize, $y * $pixelSize, $pixelSize, $pixelSize)
            $brush.Dispose()
        }
    }
    
    $graphics.Dispose()
    $bitmap.Save("$outputPath\$fileName.png", [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
    
    Write-Host "Created: $fileName.png"
}

# GHOST - Gray ghostly figure
$ghostPattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,1,2,1,2,2,1,2,1,0),
    @(1,2,2,1,2,2,1,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,1,2,1,2,1,2,1,0),
    @(0,1,0,1,0,1,0,1,0,0)
)
Create-PixelIcon "ghost" 48 ([System.Drawing.Color]::FromArgb(170,170,170)) ([System.Drawing.Color]::FromArgb(220,220,220)) $ghostPattern

# SPEEDSTER - Yellow lightning bolt
$speedsterPattern = @(
    @(0,0,0,1,1,0,0,0,0,0),
    @(0,0,1,2,2,1,0,0,0,0),
    @(0,1,2,2,2,2,1,0,0,0),
    @(1,2,2,2,2,2,2,1,0,0),
    @(0,0,0,1,2,2,2,2,1,0),
    @(0,0,0,0,1,2,2,2,2,1),
    @(0,0,0,1,2,2,2,2,1,0),
    @(0,0,1,2,2,2,1,0,0,0),
    @(0,1,2,2,1,0,0,0,0,0),
    @(0,1,1,0,0,0,0,0,0,0)
)
Create-PixelIcon "speedster" 48 ([System.Drawing.Color]::FromArgb(255,255,0)) ([System.Drawing.Color]::FromArgb(255,255,150)) $speedsterPattern

# BREAKER - Brown hammer/fist
$breakerPattern = @(
    @(0,0,0,0,1,1,1,0,0,0),
    @(0,0,0,1,2,2,2,1,0,0),
    @(0,0,1,2,2,2,2,2,1,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,1,1,1,1,1,0,0)
)
Create-PixelIcon "breaker" 48 ([System.Drawing.Color]::FromArgb(139,69,19)) ([System.Drawing.Color]::FromArgb(180,100,50)) $breakerPattern

# BLINKER - Purple eye with motion
$blinkerPattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,2,1,1,2,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,2,1,1,2,2,2,1),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,1,1,1,0,0,0)
)
Create-PixelIcon "blinker" 48 ([System.Drawing.Color]::FromArgb(138,43,226)) ([System.Drawing.Color]::FromArgb(180,100,250)) $blinkerPattern

# ELITE - Magenta crown
$elitePattern = @(
    @(1,0,1,0,1,0,1,0,1,0),
    @(1,1,1,1,1,1,1,1,1,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,0,0,0,0,0,0,0)
)
Create-PixelIcon "elite" 48 ([System.Drawing.Color]::FromArgb(255,0,255)) ([System.Drawing.Color]::FromArgb(255,100,255)) $elitePattern

# FIREBALL - Orange/red fireball
$fireballPattern = @(
    @(0,0,0,1,1,1,0,0,0,0),
    @(0,0,1,2,2,2,1,0,0,0),
    @(0,1,2,2,2,2,2,1,0,0),
    @(1,2,2,2,2,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,1,0),
    @(0,1,2,2,2,2,2,1,0,0),
    @(0,0,1,2,2,2,1,0,0,0),
    @(0,0,0,1,1,1,0,0,0,0),
    @(0,0,0,0,0,0,0,0,0,0)
)
Create-PixelIcon "fireball" 48 ([System.Drawing.Color]::FromArgb(255,69,0)) ([System.Drawing.Color]::FromArgb(255,140,0)) $fireballPattern

# FREEZE - Cyan snowflake
$freezePattern = @(
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,1,0,1,1,0,1,0,0),
    @(0,1,0,0,1,1,0,0,1,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(1,1,1,2,2,2,2,1,1,1),
    @(1,1,1,2,2,2,2,1,1,1),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,1,0,0,1,1,0,0,1,0),
    @(0,0,1,0,1,1,0,1,0,0),
    @(0,0,0,0,1,1,0,0,0,0)
)
Create-PixelIcon "freeze" 48 ([System.Drawing.Color]::FromArgb(0,255,255)) ([System.Drawing.Color]::FromArgb(150,255,255)) $freezePattern

# CHAIN_LIGHTNING - Gold lightning chain
$chainLightningPattern = @(
    @(0,0,1,0,0,0,1,0,0,0),
    @(0,1,2,1,0,1,2,1,0,0),
    @(1,2,2,2,1,2,2,2,1,0),
    @(0,0,1,2,2,2,1,0,0,0),
    @(0,0,0,1,2,1,0,0,0,0),
    @(0,0,1,2,2,2,1,0,0,0),
    @(0,1,2,2,1,2,2,1,0,0),
    @(1,2,2,1,0,1,2,2,1,0),
    @(0,1,1,0,0,0,1,2,2,1),
    @(0,0,0,0,0,0,0,1,1,0)
)
Create-PixelIcon "chain_lightning" 48 ([System.Drawing.Color]::FromArgb(255,215,0)) ([System.Drawing.Color]::FromArgb(255,255,100)) $chainLightningPattern

# CONFUSE - Magenta spiral
$confusePattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,0,0,2,2,1,0),
    @(1,2,2,0,0,0,2,2,2,1),
    @(1,2,0,0,1,1,2,2,2,1),
    @(1,2,2,2,1,1,0,0,2,1),
    @(1,2,2,2,0,0,0,2,2,1),
    @(0,1,2,2,0,0,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,1,1,1,0,0,0)
)
Create-PixelIcon "confuse" 48 ([System.Drawing.Color]::FromArgb(255,0,255)) ([System.Drawing.Color]::FromArgb(255,100,255)) $confusePattern

# SHIELD - Green shield
$shieldPattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0)
)
Create-PixelIcon "shield" 48 ([System.Drawing.Color]::FromArgb(0,255,0)) ([System.Drawing.Color]::FromArgb(100,255,100)) $shieldPattern

# TELEPORT - Purple portal
$teleportPattern = @(
    @(0,0,1,1,1,1,1,1,0,0),
    @(0,1,2,2,0,0,2,2,1,0),
    @(1,2,2,0,0,0,0,2,2,1),
    @(1,2,0,0,0,0,0,0,2,1),
    @(1,2,0,0,0,0,0,0,2,1),
    @(1,2,0,0,0,0,0,0,2,1),
    @(1,2,0,0,0,0,0,0,2,1),
    @(1,2,2,0,0,0,0,2,2,1),
    @(0,1,2,2,0,0,2,2,1,0),
    @(0,0,1,1,1,1,1,1,0,0)
)
Create-PixelIcon "teleport" 48 ([System.Drawing.Color]::FromArgb(138,43,226)) ([System.Drawing.Color]::FromArgb(180,100,250)) $teleportPattern

# SPEED - White/gray speedlines
$speedPattern = @(
    @(1,0,0,0,1,0,0,0,0,0),
    @(0,1,0,0,1,1,0,0,0,0),
    @(0,0,1,0,1,1,1,0,0,0),
    @(0,0,0,1,2,2,2,1,0,0),
    @(0,0,0,0,2,2,2,2,1,0),
    @(0,0,0,0,2,2,2,2,1,0),
    @(0,0,0,1,2,2,2,1,0,0),
    @(0,0,1,0,1,1,1,0,0,0),
    @(0,1,0,0,1,1,0,0,0,0),
    @(1,0,0,0,1,0,0,0,0,0)
)
Create-PixelIcon "speed" 48 ([System.Drawing.Color]::FromArgb(255,255,255)) ([System.Drawing.Color]::FromArgb(220,220,220)) $speedPattern

# DASH - White arrow
$dashPattern = @(
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,0,1,2,1,0,0,0),
    @(0,0,0,0,1,2,2,1,0,0),
    @(1,1,1,1,1,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,1,1,1,1,2,2,2,1,0),
    @(0,0,0,0,1,2,2,1,0,0),
    @(0,0,0,0,1,2,1,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0)
)
Create-PixelIcon "dash" 48 ([System.Drawing.Color]::FromArgb(255,255,255)) ([System.Drawing.Color]::FromArgb(220,220,220)) $dashPattern

# KAMIKAZE - Red explosion
$kamikazePattern = @(
    @(0,1,0,0,0,0,0,0,1,0),
    @(0,0,1,0,1,1,0,1,0,0),
    @(1,0,0,1,2,2,1,0,0,1),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(1,0,0,1,2,2,1,0,0,1),
    @(0,0,1,0,1,1,0,1,0,0),
    @(0,1,0,0,0,0,0,0,1,0)
)
Create-PixelIcon "kamikaze" 48 ([System.Drawing.Color]::FromArgb(255,0,0)) ([System.Drawing.Color]::FromArgb(255,100,0)) $kamikazePattern

# PHANTOM - Gray transparent ghost
$phantomPattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,1,2,1,2,2,1,2,1,0),
    @(1,2,2,1,2,2,1,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,1,1,1,0,0,0)
)
Create-PixelIcon "phantom" 48 ([System.Drawing.Color]::FromArgb(170,170,170)) ([System.Drawing.Color]::FromArgb(220,220,220)) $phantomPattern

# MINER - Brown pickaxe
$minerPattern = @(
    @(0,0,0,0,0,1,1,1,0,0),
    @(0,0,0,0,1,2,2,1,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,1,0,0,0,0),
    @(0,0,0,1,1,0,0,0,0,0),
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,0,0,1,1,0,0,0),
    @(0,0,0,0,0,0,1,1,0,0),
    @(0,0,0,0,0,0,0,1,1,0),
    @(0,0,0,0,0,0,0,0,1,0)
)
Create-PixelIcon "miner" 48 ([System.Drawing.Color]::FromArgb(139,69,19)) ([System.Drawing.Color]::FromArgb(180,100,50)) $minerPattern

# MAGNET - Pink magnet
$magnetPattern = @(
    @(1,1,1,1,0,0,1,1,1,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(1,2,2,1,0,0,1,2,2,1),
    @(0,1,2,1,0,0,1,2,1,0),
    @(0,0,1,2,1,1,2,1,0,0),
    @(0,0,0,1,1,1,1,0,0,0)
)
Create-PixelIcon "magnet" 48 ([System.Drawing.Color]::FromArgb(255,105,180)) ([System.Drawing.Color]::FromArgb(255,150,200)) $magnetPattern

# TIME_STOP - Yellow clock
$timeStopPattern = @(
    @(0,0,1,1,1,1,1,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,2,1,1,2,2,2,1),
    @(1,2,2,2,1,1,2,2,2,1),
    @(1,2,1,1,1,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,1,1,1,1,1,0,0)
)
Create-PixelIcon "time_stop" 48 ([System.Drawing.Color]::FromArgb(255,255,0)) ([System.Drawing.Color]::FromArgb(255,255,150)) $timeStopPattern

# DECOY - Orange fake hero
$decoyPattern = @(
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,1,2,0,0,2,1,0,0),
    @(0,1,2,0,0,0,0,2,1,0),
    @(0,1,1,0,0,0,0,1,1,0)
)
Create-PixelIcon "decoy" 48 ([System.Drawing.Color]::FromArgb(255,165,0)) ([System.Drawing.Color]::FromArgb(255,200,100)) $decoyPattern

# HACK - Green circuit board
$hackPattern = @(
    @(1,1,1,1,1,1,1,1,1,1),
    @(1,2,0,2,0,0,2,0,2,1),
    @(1,0,2,2,2,2,2,2,0,1),
    @(1,2,2,1,2,2,1,2,2,1),
    @(1,0,2,2,1,1,2,2,0,1),
    @(1,0,2,2,1,1,2,2,0,1),
    @(1,2,2,1,2,2,1,2,2,1),
    @(1,0,2,2,2,2,2,2,0,1),
    @(1,2,0,2,0,0,2,0,2,1),
    @(1,1,1,1,1,1,1,1,1,1)
)
Create-PixelIcon "hack" 48 ([System.Drawing.Color]::FromArgb(0,255,0)) ([System.Drawing.Color]::FromArgb(100,255,100)) $hackPattern

# PUSH - Orange wave
$pushPattern = @(
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,0,0,2,2,2,2,0,0,1),
    @(1,0,0,0,2,2,0,0,0,1),
    @(1,0,0,0,0,0,0,0,0,1),
    @(0,1,0,0,0,0,0,0,1,0),
    @(0,0,1,1,1,1,1,1,0,0)
)
Create-PixelIcon "push" 48 ([System.Drawing.Color]::FromArgb(255,136,0)) ([System.Drawing.Color]::FromArgb(255,180,100)) $pushPattern

# NOVA - Multi-color explosion (using orange/gold)
$novaPattern = @(
    @(0,0,1,0,0,0,0,1,0,0),
    @(0,1,0,0,0,0,0,0,1,0),
    @(1,0,0,1,1,1,1,0,0,1),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(1,0,0,1,1,1,1,0,0,1),
    @(0,1,0,0,0,0,0,0,1,0),
    @(0,0,1,0,0,0,0,1,0,0)
)
Create-PixelIcon "nova" 48 ([System.Drawing.Color]::FromArgb(255,140,0)) ([System.Drawing.Color]::FromArgb(255,215,0)) $novaPattern

# OVERDRIVE - Red power-up
$overdrivePattern = @(
    @(0,0,0,1,1,1,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,1,1,1,1,2,2,1),
    @(1,2,2,1,1,1,1,2,2,1),
    @(1,2,2,1,1,1,1,2,2,1),
    @(1,2,2,1,1,1,1,2,2,1),
    @(0,1,2,2,2,2,2,2,1,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,0,0,1,1,1,1,0,0,0)
)
Create-PixelIcon "overdrive" 48 ([System.Drawing.Color]::FromArgb(255,0,0)) ([System.Drawing.Color]::FromArgb(255,100,100)) $overdrivePattern

# VORTEX - Purple swirl
$vortexPattern = @(
    @(0,0,1,1,1,1,1,0,0,0),
    @(0,1,2,2,2,2,2,1,0,0),
    @(1,2,2,0,0,0,2,2,1,0),
    @(1,2,0,0,0,1,2,2,2,1),
    @(1,2,0,0,1,2,2,2,2,1),
    @(1,2,2,2,2,1,0,0,2,1),
    @(1,2,2,2,1,0,0,0,2,1),
    @(0,1,2,2,0,0,0,2,2,1),
    @(0,0,1,2,2,2,2,2,1,0),
    @(0,0,0,1,1,1,1,1,0,0)
)
Create-PixelIcon "vortex" 48 ([System.Drawing.Color]::FromArgb(138,43,226)) ([System.Drawing.Color]::FromArgb(180,100,250)) $vortexPattern

# PRISM - Multi-color prism (using cyan/magenta)
$prismPattern = @(
    @(0,0,0,0,1,1,0,0,0,0),
    @(0,0,0,1,2,2,1,0,0,0),
    @(0,0,1,2,2,2,2,1,0,0),
    @(0,1,2,2,2,2,2,2,1,0),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,2,2,2,2,2,2,2,2,1),
    @(1,1,1,1,1,1,1,1,1,1)
)
Create-PixelIcon "prism" 48 ([System.Drawing.Color]::FromArgb(0,255,255)) ([System.Drawing.Color]::FromArgb(255,0,255)) $prismPattern

Write-Host "`n=== All skill icons created successfully! ==="
