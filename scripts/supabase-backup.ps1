<#
.SYNOPSIS
    Back up or restore the KKG tables (the public schema) of a Supabase database.

.DESCRIPTION
    Backup writes two files into backups\<date-time>\ at the repository root:
      schema.sql  tables, views, functions, triggers, indexes, RLS policies, grants
      data.sql    every row in the public schema
    The backups folder is git-ignored: backups contain customer and employee
    data and must never be committed.

    Restore loads a backup folder into an EMPTY Supabase project (for example a
    new project, or a branch). It refuses to run if the target already has the
    KKG tables, so it can never overwrite live data. Everything runs in one
    transaction: if any statement fails, nothing is changed.

    Not included: Supabase Auth accounts (auth schema), Storage files, and
    project settings. Re-create sign-ins in the new project; app_user rows are
    restored but only work once matching auth users exist again.

    Requires the PostgreSQL 17 client tools (pg_dump, psql), version 17 or
    newer to match the Supabase server. Install them with:
      winget install PostgreSQL.PostgreSQL.17
    (the installer can skip the server; only the command line tools are needed).

.PARAMETER Action
    Backup or Restore.

.PARAMETER DbUrl
    Postgres connection string. Defaults to the SUPABASE_DB_URL environment
    variable. Copy it from the Supabase dashboard: Connect > Session pooler.
    It contains the database password: keep it in an environment variable for
    the current PowerShell window only, never in a file in this repository.

.PARAMETER BackupDir
    Restore only: the backup folder to load, for example backups\20261208-153000.

.PARAMETER Yes
    Restore only: skip the confirmation prompt.

.EXAMPLE
    $env:SUPABASE_DB_URL = '<session pooler connection string>'
    .\scripts\supabase-backup.ps1 -Action Backup

.EXAMPLE
    $env:SUPABASE_DB_URL = '<connection string of the EMPTY target project>'
    .\scripts\supabase-backup.ps1 -Action Restore -BackupDir backups\20261208-153000
#>
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Backup', 'Restore')]
    [string] $Action,

    [string] $DbUrl = $env:SUPABASE_DB_URL,

    [string] $BackupDir,

    [switch] $Yes
)

$ErrorActionPreference = 'Stop'
$requiredMajorVersion = 17

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$backupsRoot = Join-Path $repositoryRoot 'backups'

# Finds pg_dump / psql on PATH, or in the default PostgreSQL install folder.
function Find-PgTool([string] $name) {
    $command = Get-Command "$name.exe" -ErrorAction SilentlyContinue
    if ($null -ne $command) { return $command.Source }

    $installRoot = Join-Path $env:ProgramFiles 'PostgreSQL'
    if (Test-Path -LiteralPath $installRoot) {
        $candidate = Get-ChildItem -LiteralPath $installRoot -Directory |
            Where-Object { $_.Name -match '^\d+$' } |
            Sort-Object { [int] $_.Name } -Descending |
            ForEach-Object { Join-Path $_.FullName "bin\$name.exe" } |
            Where-Object { Test-Path -LiteralPath $_ } |
            Select-Object -First 1
        if ($candidate) { return $candidate }
    }

    throw "$name was not found. Install the PostgreSQL $requiredMajorVersion client tools (winget install PostgreSQL.PostgreSQL.$requiredMajorVersion) and reopen PowerShell."
}

function Assert-PgToolVersion([string] $path) {
    $versionText = (& $path --version) -join ' '
    if ($versionText -notmatch '(\d+)(\.\d+)?') {
        throw "Could not read the version of '$path'."
    }
    if ([int] $Matches[1] -lt $requiredMajorVersion) {
        throw "'$path' is version $($Matches[1]); Supabase runs PostgreSQL $requiredMajorVersion, so version $requiredMajorVersion or newer is needed."
    }
    Write-Host "Using $versionText"
}

function Assert-DbUrl {
    if ([string]::IsNullOrWhiteSpace($DbUrl)) {
        throw 'No connection string. Set $env:SUPABASE_DB_URL (Supabase dashboard > Connect > Session pooler) or pass -DbUrl.'
    }
    if ($DbUrl -notmatch '^postgres(ql)?://') {
        throw 'The connection string must start with postgresql:// (copy the URI form from the dashboard).'
    }
}

# Host and database name only, so the password is never printed.
function Get-SafeTarget {
    if ($DbUrl -match '@([^/?]+)(/[^?]*)?') { return "$($Matches[1])$($Matches[2])" }
    return '(connection string)'
}

function Invoke-Backup {
    $pgDump = Find-PgTool 'pg_dump'
    Assert-PgToolVersion $pgDump
    Assert-DbUrl

    New-Item -ItemType Directory -Force -Path $backupsRoot | Out-Null
    $folder = Join-Path $backupsRoot (Get-Date -Format 'yyyyMMdd-HHmmss')
    New-Item -ItemType Directory -Path $folder | Out-Null
    $schemaFile = Join-Path $folder 'schema.sql'
    $dataFile = Join-Path $folder 'data.sql'

    Write-Host "Backing up the public schema of $(Get-SafeTarget)..."

    & $pgDump --dbname $DbUrl --schema=public --schema-only --no-owner --file $schemaFile
    if ($LASTEXITCODE -ne 0) { throw "pg_dump (schema) failed with exit code $LASTEXITCODE." }

    & $pgDump --dbname $DbUrl --schema=public --data-only --no-owner --file $dataFile
    if ($LASTEXITCODE -ne 0) { throw "pg_dump (data) failed with exit code $LASTEXITCODE." }

    # Every Supabase project already has a public schema; don't fail on it.
    $schemaText = [System.IO.File]::ReadAllText($schemaFile)
    $schemaText = [regex]::Replace($schemaText, '(?m)^CREATE SCHEMA public;', 'CREATE SCHEMA IF NOT EXISTS public;')
    [System.IO.File]::WriteAllText($schemaFile, $schemaText, (New-Object System.Text.UTF8Encoding $false))

    $info = @(
        "Backup of: $(Get-SafeTarget)"
        "Taken at:  $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')"
        "Tool:      $((& $pgDump --version) -join ' ')"
        'Contents:  public schema only (no Auth users, Storage files or project settings)'
    )
    Set-Content -LiteralPath (Join-Path $folder 'info.txt') -Value $info -Encoding utf8

    $sizeKb = [math]::Round(((Get-ChildItem -LiteralPath $folder -File | Measure-Object Length -Sum).Sum) / 1KB)
    Write-Host "Backup written to $folder ($sizeKb KB)."
    Write-Host 'It contains customer and employee data: keep it private and do not commit it.'
}

function Invoke-Restore {
    if ([string]::IsNullOrWhiteSpace($BackupDir)) {
        throw 'Pass -BackupDir with the backup folder to restore, for example backups\20261208-153000.'
    }
    $folder = (Resolve-Path -LiteralPath $BackupDir).Path
    $schemaFile = Join-Path $folder 'schema.sql'
    $dataFile = Join-Path $folder 'data.sql'
    foreach ($file in @($schemaFile, $dataFile)) {
        if (-not (Test-Path -LiteralPath $file)) { throw "Missing $file. Is this a backup folder made by this script?" }
    }

    $psql = Find-PgTool 'psql'
    Assert-PgToolVersion $psql
    Assert-DbUrl

    $target = Get-SafeTarget
    $existing = & $psql --dbname $DbUrl --no-psqlrc --tuples-only --no-align --command "select to_regclass('public.customer') is not null"
    if ($LASTEXITCODE -ne 0) { throw "Could not connect to $target (exit code $LASTEXITCODE)." }
    if (($existing -join '').Trim() -eq 't') {
        throw "$target already has the KKG tables. Restore only into an empty Supabase project, so live data is never overwritten."
    }

    if (-not $Yes) {
        $answer = Read-Host "Restore $folder into $target? Type RESTORE to continue"
        if ($answer -cne 'RESTORE') {
            Write-Host 'Cancelled; nothing was changed.'
            return
        }
    }

    Write-Host "Restoring into $target..."
    # One transaction: schema first, then rows with triggers switched off
    # (session_replication_role = replica), so restored rows keep their
    # original stamps and do not add audit_log entries.
    & $psql --dbname $DbUrl --no-psqlrc --single-transaction --set ON_ERROR_STOP=1 --quiet `
        --command 'create extension if not exists pg_trgm with schema extensions' `
        --file $schemaFile `
        --command 'set session_replication_role = replica' `
        --file $dataFile `
        --command 'set session_replication_role = origin'
    if ($LASTEXITCODE -ne 0) { throw "Restore failed with exit code $LASTEXITCODE. Nothing was changed." }

    & $psql --dbname $DbUrl --no-psqlrc --quiet --command 'analyze'
    & $psql --dbname $DbUrl --no-psqlrc --command @'
select 'customer' as table_name, count(*) as row_count from public.customer
union all select 'product', count(*) from public.product
union all select 'pricehist', count(*) from public.pricehist
union all select 'employee', count(*) from public.employee
union all select 'jobhistory', count(*) from public.jobhistory
union all select 'sales', count(*) from public.sales
'@
    Write-Host 'Restore finished. Re-create Auth users in this project before signing in.'
}

if ($Action -eq 'Backup') { Invoke-Backup } else { Invoke-Restore }
