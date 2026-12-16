# First deployment to the known DRAFT version only.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$AppId = '13103504'
$VersionId = '21750471'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22+ is required.' }
if (-not (Get-Command mapps -ErrorAction SilentlyContinue)) { throw 'Install and authenticate the monday apps CLI first.' }
$tests = Get-ChildItem -LiteralPath '.github/tests' -Filter '*.test.cjs' | ForEach-Object { $_.FullName }
if (-not $tests) { throw 'No tests found.' }
& node --test @tests
if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
& node '.github/tests/validate-static.cjs'
if ($LASTEXITCODE -ne 0) { throw 'Static validation failed.' }
Write-Host 'Checking the exact app and draft version...'
$versions = & mapps app-version:list -i $AppId
if ($LASTEXITCODE -ne 0) { throw 'Could not list app versions. Authenticate the CLI.' }
$matching = @($versions | Where-Object { $_ -match "\b$VersionId\b" -and $_ -match "\b$AppId\b" -and $_ -match '\bdraft\b' })
if ($matching.Count -ne 1) { throw 'The specified version is not uniquely confirmed as a draft. No deployment made.' }
$features = & mapps app-features:list -a $AppId -i $VersionId
if ($LASTEXITCODE -ne 0 -or -not ($features -match 'AppFeatureBoardView')) { throw 'Create the Board View feature on the draft version before deploying.' }
$stage = Join-Path ([IO.Path]::GetTempPath()) ("holden-material-orders-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
try {
    Copy-Item -LiteralPath 'index.html' -Destination $stage
    Copy-Item -LiteralPath 'js' -Destination $stage -Recurse
    Write-Host "Deploying client-side code to draft version $VersionId only..."
    & mapps code:push --client-side -d $stage -i $VersionId
    if ($LASTEXITCODE -ne 0) { throw 'Initial deployment failed. Check CLI output.' }
    Write-Host 'Draft upload succeeded. Verify the app on board 5109882295 and promote the version manually only after acceptance tests.'
} finally {
    Remove-Item -LiteralPath $stage -Recurse -Force
}
