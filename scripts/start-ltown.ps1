# Requires Docker Desktop and Node 22+.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $image = 'aquatwin-x-main-backend:latest'
    $container = 'aquatwin-ltown-api'
    $api = 'http://127.0.0.1:8011'
    $site = 'http://127.0.0.1:5181'
    $running = docker ps --filter "name=^/$container$" --format '{{.Names}}'
    if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop first.' }
    if ($running -ne $container) {
        if (-not (docker image ls $image -q)) {
            docker build --file docker/backend.Dockerfile --tag $image .
            if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
        }
        $common = @('--mount',"type=bind,source=$root,target=/app",'-w','/app',
            '-e','OPENBLAS_NUM_THREADS=1','-e','OMP_NUM_THREADS=1','-e','AQUATWIN_RUNTIME_MODE=real')
        function Invoke-LTownModule {
            docker run --rm @common $image python -m @args
            if ($LASTEXITCODE -ne 0) { throw "Failed to run $args" }
        }
        if (-not (Test-Path data/networks/l-town-24h.inp)) {
            Invoke-LTownModule simulation.ltown.prepare
        }
        if (-not (Test-Path data/processed/ltown/detector.json)) {
            if (-not (Test-Path data/processed/ltown/dataset/manifest.json)) {
                Invoke-LTownModule simulation.ltown.dataset --workers 4
            }
            Invoke-LTownModule simulation.ltown.validate_dataset
            Invoke-LTownModule simulation.ltown.train fit
            Invoke-LTownModule simulation.ltown.train evaluate
        }
        $server = @('-e',"AQUATWIN_CORS_ORIGINS=$site,http://localhost:5181",$image,
                    'python','-m','uvicorn','backend.app.main:app','--host','0.0.0.0','--port','8000')
        docker run --rm -d --name $container -p 127.0.0.1:8011:8000 @common @server
        if ($LASTEXITCODE -ne 0) { throw 'Could not start API on 8011.' }
    }
    $ready = $false
    for ($i = 0; $i -lt 40; $i++) {
        try {
            $health = Invoke-RestMethod "$api/api/health/runtime" -TimeoutSec 3
            $ready = $health.runtime.effective_mode -eq 'real' -and $health.runtime.wntr_available
            if ($ready) { break }
        } catch { Start-Sleep -Seconds 1 }
    }
    if (-not $ready) { throw 'Check Real WNTR and port 8011.' }
    Write-Host "L-Town API ready. Dashboard $site"
    $active = $false
    try { $active = (Invoke-WebRequest $site -TimeoutSec 2 -UseBasicParsing).Content -match 'AquaTwin-X' }
    catch { $active = $false }
    if (-not $active) {
        Set-Location frontend
        if (-not (Test-Path node_modules/lucide-react) -or -not (Test-Path node_modules/react-is) -or -not (Test-Path node_modules/pdfmake)) {
            npm ci
            if ($LASTEXITCODE -ne 0) { throw 'Frontend install failed.' }
        }
        $env:VITE_API_URL = $api
        node node_modules/vite/bin/vite.js --port 5181 --strictPort --host 127.0.0.1
    }
} finally {
    Pop-Location
}
