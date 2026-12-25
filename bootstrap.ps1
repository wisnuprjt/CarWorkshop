[CmdletBinding()]
param(
    [switch]$BackendOnly,
    [switch]$FrontendOnly
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$BackendPath = Join-Path $Root 'car-workshop-api'
$FrontendPath = Join-Path $Root 'car-workshop-cms'

function Assert-Command {
    param([string]$Name)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Perintah '$Name' tidak ditemukan. Pastikan sudah terinstal dan masuk PATH."
    }
}

function Invoke-External {
    param(
        [string]$Command,
        [string[]]$Arguments,
        [string]$WorkingDirectory
    )
    Push-Location $WorkingDirectory
    try {
        Write-Host "`n> $Command $($Arguments -join ' ')" -ForegroundColor Cyan
        & $Command @Arguments
        if ($LASTEXITCODE -ne 0) {
            throw "Perintah gagal dengan exit code $LASTEXITCODE : $Command $($Arguments -join ' ')"
        }
    }
    finally {
        Pop-Location
    }
}

function Assert-EmptyScaffoldDirectory {
    param([string]$Path)
    if (Test-Path $Path) {
        $items = @(Get-ChildItem -LiteralPath $Path -Force)
        $unexpected = @($items | Where-Object { $_.Name -ne '.gitkeep' })
        if ($unexpected.Count -gt 0) {
            throw "Folder '$Path' sudah berisi file. Demi keamanan, installer tidak akan menghapusnya. Pindahkan/rename folder tersebut lalu jalankan ulang."
        }
        Remove-Item -LiteralPath $Path -Recurse -Force
    }
}

function Ensure-DirectoryTree {
    param(
        [string]$ProjectPath,
        [string]$ManifestPath
    )
    Get-Content -LiteralPath $ManifestPath | ForEach-Object {
        $relative = $_.Trim()
        if ($relative) {
            $target = Join-Path $ProjectPath $relative
            New-Item -ItemType Directory -Path $target -Force | Out-Null
            $keep = Join-Path $target '.gitkeep'
            if (-not (Test-Path $keep)) {
                New-Item -ItemType File -Path $keep -Force | Out-Null
            }
        }
    }
}

function Set-EnvValue {
    param([string]$Path, [string]$Key, [string]$Value)
    $content = Get-Content -LiteralPath $Path -Raw
    $escapedKey = [regex]::Escape($Key)
    $line = "$Key=$Value"
    if ($content -match "(?m)^$escapedKey=.*$") {
        $content = [regex]::Replace($content, "(?m)^$escapedKey=.*$", [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $line }, 1)
    }
    else {
        $content = $content.TrimEnd() + "`r`n$line`r`n"
    }
    Set-Content -LiteralPath $Path -Value $content -NoNewline
}

function Install-Backend {
    Write-Host "`n=== BACKEND: Laravel 13 ===" -ForegroundColor Green
    Assert-Command 'php'
    Assert-Command 'composer'

    $phpVersionText = (& php -r 'echo PHP_VERSION;').Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Tidak dapat membaca versi PHP.' }
    $phpVersion = [version]$phpVersionText
    if ($phpVersion -lt [version]'8.3.0') {
        throw "Laravel 13 membutuhkan PHP >= 8.3. PHP terdeteksi: $phpVersionText"
    }
    Write-Host "PHP $phpVersionText terdeteksi."

    $backendAlreadyCreated = Test-Path (Join-Path $BackendPath 'artisan')
    if (-not $backendAlreadyCreated) {
        Assert-EmptyScaffoldDirectory $BackendPath
        Invoke-External 'composer' @('create-project', 'laravel/laravel:^13.0', 'car-workshop-api', '--no-interaction') $Root
    }
    else {
        Write-Host 'Laravel project sudah ada; melanjutkan konfigurasi yang belum selesai.'
    }

    $envExample = Join-Path $BackendPath '.env.example'
    Copy-Item (Join-Path $Root 'templates/backend/.env.example') $envExample -Force
    $envFile = Join-Path $BackendPath '.env'
    if (-not $backendAlreadyCreated -or -not (Test-Path $envFile)) {
        Copy-Item $envExample $envFile -Force
    }

    # Register the API route file using Laravel 13's Application::withRouting().
    $bootstrapFile = Join-Path $BackendPath 'bootstrap/app.php'
    $bootstrapContent = Get-Content -LiteralPath $bootstrapFile -Raw
    if ($bootstrapContent -notmatch 'api:\s*__DIR__\s*\.\s*[''"]\.\./routes/api\.php[''"]') {
        $needle = "web: __DIR__.'/../routes/web.php',"
        if (-not $bootstrapContent.Contains($needle)) {
            throw "Tidak menemukan konfigurasi web route pada bootstrap/app.php. Tambahkan parameter api: __DIR__.'/../routes/api.php' secara manual sesuai dokumentasi Laravel 13."
        }
        $bootstrapContent = $bootstrapContent.Replace($needle, $needle + "`r`n        api: __DIR__.'/../routes/api.php',")
        Set-Content -LiteralPath $bootstrapFile -Value $bootstrapContent -NoNewline
    }
    Copy-Item (Join-Path $Root 'templates/backend/routes-api.php') (Join-Path $BackendPath 'routes/api.php') -Force

    # Configure an API guard for the JWT driver.
    $authConfigPath = Join-Path $BackendPath 'config/auth.php'
    $authContent = Get-Content -LiteralPath $authConfigPath -Raw
    if ($authContent -notmatch "'api'\s*=>\s*\[") {
        $guardNeedle = "'guards' => ["
        if (-not $authContent.Contains($guardNeedle)) {
            throw "Tidak menemukan bagian guards pada config/auth.php. Konfigurasikan guard api dengan driver jwt secara manual."
        }
        $guardBlock = "'guards' => [`r`n        'api' => [`r`n            'driver' => 'jwt',`r`n            'provider' => 'users',`r`n        ],"
        $authContent = $authContent.Replace($guardNeedle, $guardBlock)
        Set-Content -LiteralPath $authConfigPath -Value $authContent -NoNewline
    }

    Invoke-External 'composer' @('require', 'php-open-source-saver/jwt-auth:^2.10', '--no-interaction') $BackendPath
    if (-not (Test-Path (Join-Path $BackendPath 'config/jwt.php'))) {
        Invoke-External 'php' @('artisan', 'vendor:publish', '--provider=PHPOpenSourceSaver\JWTAuth\Providers\LaravelServiceProvider', '--force') $BackendPath
    }

    $envContent = Get-Content -LiteralPath $envFile -Raw
    if ($envContent -match '(?m)^APP_KEY=\s*$') {
        Invoke-External 'php' @('artisan', 'key:generate', '--force') $BackendPath
    }
    if ($envContent -notmatch '(?m)^JWT_SECRET=.+$') {
        Invoke-External 'php' @('artisan', 'jwt:secret', '--force') $BackendPath
    }
    Set-EnvValue $envFile 'JWT_TTL' '1440'

    Ensure-DirectoryTree $BackendPath (Join-Path $Root 'scripts/backend-directories.txt')

    Write-Host "`nBackend berhasil dibuat." -ForegroundColor Green
    Write-Host "Berikutnya: buat database 'car_workshop' di MySQL, periksa car-workshop-api/.env, lalu jalankan migrasi setelah database siap."
}

function Install-Frontend {
    Write-Host "`n=== FRONTEND: Next.js 16 ===" -ForegroundColor Green
    Assert-Command 'node'
    Assert-Command 'npm'
    Assert-Command 'npx'

    $nodeVersionText = (& node -p 'process.versions.node').Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Tidak dapat membaca versi Node.js.' }
    $nodeVersion = [version]$nodeVersionText
    if ($nodeVersion -lt [version]'20.9.0') {
        throw "Next.js 16 membutuhkan Node.js >= 20.9. Node terdeteksi: $nodeVersionText"
    }
    Write-Host "Node.js $nodeVersionText terdeteksi."

    $frontendAlreadyCreated = Test-Path (Join-Path $FrontendPath 'package.json')
    if (-not $frontendAlreadyCreated) {
        Assert-EmptyScaffoldDirectory $FrontendPath
        Invoke-External 'npx.cmd' @('create-next-app@16', 'car-workshop-cms', '--yes', '--typescript', '--tailwind', '--eslint', '--app', '--src-dir', '--use-npm') $Root
    }
    else {
        Write-Host 'Next.js project sudah ada; melanjutkan konfigurasi yang belum selesai.'
    }
    Invoke-External 'npm.cmd' @('install', 'lucide-react') $FrontendPath

    Copy-Item (Join-Path $Root 'templates/frontend/.env.local.example') (Join-Path $FrontendPath '.env.local.example') -Force
    Copy-Item (Join-Path $Root 'templates/frontend/.env.local.example') (Join-Path $FrontendPath '.env.local') -Force
    Ensure-DirectoryTree $FrontendPath (Join-Path $Root 'scripts/frontend-directories.txt')

    Write-Host "`nFrontend berhasil dibuat." -ForegroundColor Green
    Write-Host "shadcn/ui dapat diinisialisasi dari folder CMS dengan: npx shadcn@latest init"
}

Write-Host 'Car Workshop Management System — Bootstrap' -ForegroundColor Yellow
Write-Host 'Installer membuat project framework yang sesungguhnya. Koneksi internet diperlukan.'

if ($BackendOnly -and $FrontendOnly) {
    throw 'Gunakan -BackendOnly atau -FrontendOnly, bukan keduanya.'
}

if (-not $FrontendOnly) { Install-Backend }
if (-not $BackendOnly) { Install-Frontend }

Write-Host "`n=== SELESAI ===" -ForegroundColor Green
Write-Host 'Baca README.md untuk konfigurasi database, Laragon, dan menjalankan aplikasi.'
