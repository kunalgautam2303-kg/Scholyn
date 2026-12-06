param(
  [switch]$SkipInstall,
  [switch]$Login
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$FirebaseVersion = '14.15.2'
$ProjectId = 'scholyn-49ea2'
$ExpectedRemote = 'https://github.com/kunalgautamsa2303/CareerGuide.git'
$OriginalRoot = (Get-Location).Path
$WorktreePath = Join-Path $env:TEMP ("scholyn-production-" + [guid]::NewGuid().ToString('N'))
$LogPath = Join-Path $env:TEMP 'scholyn-deploy-last.log'
$WorktreeCreated = $false

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Command $($Arguments -join ' ') failed with exit code $LASTEXITCODE."
  }
}

function Invoke-GitFetchWithRetry {
  $attempts = 5
  for ($attempt = 1; $attempt -le $attempts; $attempt += 1) {
    Write-Host "Fetching latest origin/main (attempt $attempt/$attempts)..."
    & git fetch origin main
    if ($LASTEXITCODE -eq 0) {
      return
    }
    if ($attempt -lt $attempts) {
      Start-Sleep -Seconds 4
    }
  }
  throw "Unable to fetch origin/main after $attempts attempts. Check internet/DNS and retry the same command."
}

foreach ($command in @('git', 'node', 'npm', 'npx')) {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
    throw "Required command '$command' was not found in PATH."
  }
}

$repoRoot = (git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0 -or -not $repoRoot) {
  throw 'Run this command from inside the CareerGuide repository.'
}
Set-Location $repoRoot

$remote = (git remote get-url origin).Trim()
if ($LASTEXITCODE -ne 0 -or $remote -ne $ExpectedRemote) {
  throw "This deployment wrapper only runs for $ExpectedRemote. Current origin: $remote"
}

$nodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($LASTEXITCODE -ne 0 -or $nodeMajor -ne 22) {
  throw "Scholyn production deployment requires Node 22. Current Node major version: $nodeMajor"
}

if ($Login) {
  Write-Host 'Opening Firebase CLI login...'
  Invoke-Checked -Command 'npx' -Arguments @('--yes', "firebase-tools@$FirebaseVersion", 'login')
}

try {
  Invoke-GitFetchWithRetry

  $commit = (git rev-parse origin/main).Trim()
  if ($LASTEXITCODE -ne 0 -or -not $commit) {
    throw 'Unable to resolve origin/main.'
  }

  Write-Host "Deploy target commit: $commit"
  Write-Host "Firebase project: $ProjectId"
  Write-Host "Creating isolated production worktree..."
  Invoke-Checked -Command 'git' -Arguments @('worktree', 'add', '--detach', $WorktreePath, $commit)
  $WorktreeCreated = $true

  Push-Location $WorktreePath
  try {
    if ($SkipInstall) {
      Write-Host 'SkipInstall is ignored for isolated production worktrees; exact dependencies will be installed.'
    }

    Write-Host 'Installing exact npm dependencies in isolated worktree...'
    Invoke-Checked -Command 'npm' -Arguments @('ci')

    $env:SCHOLYN_ALLOW_DETACHED_DEPLOY = '1'
    $env:SCHOLYN_DEPLOY_EXPECTED_SHA = $commit

    try {
      if (Test-Path $LogPath) {
        Remove-Item -Force $LogPath
      }

      Write-Host 'Running full Scholyn production build, Firebase deploy and live verification...'
      Write-Host "Full native build log: $LogPath"
      & cmd.exe /d /s /c "npm run deploy:production:local 2>&1" | Tee-Object -FilePath $LogPath
      $deployExit = $LASTEXITCODE
      if ($deployExit -ne 0) {
        Write-Host ''
        Write-Host 'Production command failed. Last 120 log lines:' -ForegroundColor Red
        if (Test-Path $LogPath) {
          Get-Content -Path $LogPath -Tail 120 | ForEach-Object { Write-Host $_ }
          Write-Host ''
          Write-Host 'Key diagnostic lines:' -ForegroundColor Yellow
          Select-String -Path $LogPath -Pattern '^Error: \[','validation failed','failed with [0-9]+ issue','failed with exit code' |
            Select-Object -Last 20 |
            ForEach-Object { Write-Host $_.Line }
        }
        throw "npm run deploy:production:local failed with exit code $deployExit."
      }
    } finally {
      Remove-Item Env:SCHOLYN_ALLOW_DETACHED_DEPLOY -ErrorAction SilentlyContinue
      Remove-Item Env:SCHOLYN_DEPLOY_EXPECTED_SHA -ErrorAction SilentlyContinue
    }
  } finally {
    Pop-Location
  }

  Write-Host ''
  Write-Host "Scholyn production deployment completed and verified for $commit."
  Write-Host "Deployment log: $LogPath"
}
catch {
  Write-Host ''
  Write-Host 'Scholyn production deployment did not complete.' -ForegroundColor Red
  Write-Host "Your normal CareerGuide checkout was not modified by the build." -ForegroundColor Yellow
  Write-Host "Deployment log: $LogPath" -ForegroundColor Yellow
  throw
}
finally {
  Set-Location $repoRoot
  if ($WorktreeCreated) {
    Write-Host 'Removing isolated production worktree...'
    & git worktree remove --force $WorktreePath *> $null
    & git worktree prune *> $null
  } elseif (Test-Path $WorktreePath) {
    Remove-Item -Recurse -Force $WorktreePath -ErrorAction SilentlyContinue
  }
}
