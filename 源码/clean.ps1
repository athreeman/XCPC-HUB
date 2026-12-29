$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $stage = Join-Path $PWD ('runtime\clean-' + (Get-Date -Format yyyyMMddHHmmssfff))
    $work = Join-Path $stage 'project'
    New-Item -ItemType Directory -Path "$work\runtime" -Force | Out-Null
    Write-Output $work
    Copy-Item ..\LICENSE, ..\THIRD_PARTY.md -Destination $stage
    Copy-Item src, tests, fixtures, assets, picker, scripts, *.cjs, *.ps1, *.nsi, *.nsh, *.json, .npmrc, requirements.txt -Destination $work -Recurse
    foreach ($file in 'runtime\electron.zip','runtime\python.zip','runtime\bin.tgz','nsis.7z') {
        if (Test-Path -LiteralPath $file -PathType Leaf) {
            Copy-Item -LiteralPath $file -Destination (Join-Path $work $file)
        }
    }
    Push-Location $work
    try {
        npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'npm ci' }
        .\prepare.ps1
        foreach ($task in 'check','test','dist:win') {
            npm.cmd run $task
            if ($LASTEXITCODE) { throw $task }
        }
    } finally { Pop-Location }
    New-Item -ItemType Directory -Path release -Force | Out-Null
    Copy-Item "$work\release\*.exe" -Destination release -Force
} finally { Pop-Location }
