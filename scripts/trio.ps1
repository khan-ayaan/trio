#Requires -Version 7.3
<#
.SYNOPSIS
    PowerShell helper wrapping Antigravity (agy) and OpenAI Codex (codex) CLI workflows.

.DESCRIPTION
    Provides subcommands to dispatch build briefs to Antigravity (agy) and run
    reviews, bug-fix escalations, and image generation via OpenAI Codex (codex).
    Scratch outputs and logs are stored under .trio/ in the current working directory.
    Requires PowerShell 7.3+ (#Requires -Version 7.3) for native argument passing
    that preserves embedded quotes.

.EXAMPLE
    pwsh -File scripts/trio.ps1 build -Brief brief.md -Effort high

.EXAMPLE
    pwsh -File scripts/trio.ps1 review -Files src/app.ts,src/util.ts -Criteria "Tests pass"

.EXAMPLE
    pwsh -File scripts/trio.ps1 fix -Bug "TypeError on empty input" -Repro "npm test"

.EXAMPLE
    pwsh -File scripts/trio.ps1 image -Prompt "Minimal geometric hero banner, no text" -Name hero.png
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$Command = 'help',

    [string]$Brief,
    [string]$Conversation,
    [string]$Effort,
    [string]$Out,

    [string[]]$Files,
    [string]$Criteria,

    [string]$Bug,
    [string]$Repro,
    [string]$Tried,

    [string]$Prompt,
    [string]$Name,
    [string]$OutDir = '.trio/images'
)

$PSNativeCommandUseErrorActionPreference = $false

function Show-Usage {
    $lines = @(
        'Usage: pwsh -File scripts/trio.ps1 <subcommand> [options]',
        '',
        'Subcommands:',
        '  build  -Brief <file> [-Conversation <id>] [-Effort high] [-Out <file>]',
        '  review [-Files a,b] [-Criteria "<text>"] [-Out <file>]',
        '  fix    -Bug "<text>" [-Repro "<cmd>"] [-Tried "<text>"] [-Out <file>]',
        '  image  -Prompt "<text>" -Name <file.png> [-OutDir <dir>] [-Out <file>]',
        '  help   Show this usage message'
    )
    Write-Output ($lines -join [Environment]::NewLine)
}

function Resolve-FullPath([string]$PathValue) {
    if ([System.IO.Path]::IsPathRooted($PathValue)) {
        return [System.IO.Path]::GetFullPath($PathValue)
    }
    return [System.IO.Path]::GetFullPath((Join-Path (Get-Location).ProviderPath $PathValue))
}

function Ensure-Dir([string]$DirPath) {
    if ($DirPath -and -not (Test-Path -LiteralPath $DirPath)) {
        $null = New-Item -ItemType Directory -Path $DirPath -Force -ErrorAction Stop
    }
}

function Prepare-OutFile([string]$PathValue) {
    Ensure-Dir (Resolve-FullPath '.trio')
    $full = Resolve-FullPath $PathValue
    $parent = Split-Path -Parent $full
    if ($parent) { Ensure-Dir $parent }
    return $full
}

function Find-Agy {
    $cmd = Get-Command agy -ErrorAction SilentlyContinue
    if ($cmd) { return $(if ($cmd.Source) { $cmd.Source } else { $cmd.Name }) }
    if ($env:LOCALAPPDATA) {
        $fallback = "$env:LOCALAPPDATA\agy\bin\agy.exe"
        if (Test-Path -LiteralPath $fallback) { return $fallback }
    }
    throw 'Antigravity CLI (agy) was not found on PATH or at $env:LOCALAPPDATA\agy\bin\agy.exe. Install Antigravity from https://antigravity.google and sign in once by running agy.'
}

function Find-Codex {
    $cmd = Get-Command codex -ErrorAction SilentlyContinue
    if ($cmd) { return $(if ($cmd.Source) { $cmd.Source } else { $cmd.Name }) }
    if ($env:LOCALAPPDATA) {
        $found = Get-ChildItem -Path "$env:LOCALAPPDATA\OpenAI\Codex\bin\*\codex.exe" -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 1
        if ($found) { return $found.FullName }
    }
    throw 'Codex CLI (codex) was not found on PATH or under $env:LOCALAPPDATA\OpenAI\Codex\bin\*\codex.exe. Install Codex from https://developers.openai.com/codex and sign in.'
}

function Test-GitChanges {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return $false }
    $inside = (& git rev-parse --is-inside-work-tree 2>$null)
    if ($LASTEXITCODE -ne 0 -or "$inside".Trim() -ne 'true') { return $false }
    $status = (& git status --porcelain 2>$null)
    return ($LASTEXITCODE -eq 0 -and ($status -join '').Trim().Length -gt 0)
}

function Invoke-CodexRun([string]$CodexExe, [string[]]$CodexArgs, [string]$OutPath) {
    $logPath = "$OutPath.log"
    $existedBefore = Test-Path -LiteralPath $OutPath
    $beforeTime = if ($existedBefore) { (Get-Item -LiteralPath $OutPath).LastWriteTimeUtc } else { $null }
    & $CodexExe @CodexArgs *> $logPath
    $code = $LASTEXITCODE
    $wasUpdated = (Test-Path -LiteralPath $OutPath) -and (-not $existedBefore -or (Get-Item -LiteralPath $OutPath).LastWriteTimeUtc -gt $beforeTime)
    if ($code -ne 0 -or -not $wasUpdated) {
        throw "Codex failed (exit code: $code, output updated: $wasUpdated). Console log: $logPath"
    }
    Write-Output (Get-Content -LiteralPath $OutPath -Raw)
}

$SafetyRule = 'Do not commit, push, deploy or delete files.'
$AgyFooter = 'You are running headless: shell commands will be denied. Use only file read/write/edit tools. Do not commit, push, deploy or delete files.'

try {
    switch ($Command.ToLowerInvariant()) {
        { $_ -in @('help', '-h', '--help', '') } {
            Show-Usage
            exit 0
        }
        'build' {
            if (-not $Brief) { throw 'build requires -Brief <file>.' }
            if (-not (Test-Path -LiteralPath $Brief)) { throw "Brief file not found: $Brief" }
            $agy = Find-Agy
            $briefText = (Get-Content -LiteralPath $Brief -Raw -ErrorAction Stop).TrimEnd() + "`n`n$AgyFooter"
            $outRel = if ($Out) { $Out } else { ".trio/build-$(Get-Date -Format 'yyyyMMdd-HHmmss').json" }
            $outPath = Prepare-OutFile $outRel
            $agyArgs = @('-p', $briefText, '--mode', 'accept-edits', '--output-format', 'json', '--print-timeout', '0')
            if ($Conversation) { $agyArgs += @('--conversation', $Conversation) }
            if ($Effort) { $agyArgs += @('--effort', $Effort) }
            $raw = (& $agy @agyArgs) -join [Environment]::NewLine
            $code = $LASTEXITCODE
            Set-Content -LiteralPath $outPath -Value $raw -Encoding utf8 -ErrorAction Stop
            try {
                $parsed = $raw | ConvertFrom-Json -ErrorAction Stop
            } catch {
                Write-Warning "Could not parse agy JSON output ($outPath). Headless agy auto-denies shell commands; make sure the brief says 'use file tools only'."
                exit 1
            }
            $convId = if ($parsed.PSObject.Properties['conversation_id'] -and $parsed.conversation_id) {
                [string]$parsed.conversation_id
            } elseif ($parsed.PSObject.Properties['conversation'] -and $parsed.conversation) {
                [string]$parsed.conversation
            } else {
                $null
            }
            if ($convId) { Write-Output "conversation_id: $convId" }
            $finalText = $null
            foreach ($k in 'response', 'result', 'text', 'output', 'content', 'message') {
                $p = $parsed.PSObject.Properties[$k]
                if ($null -ne $p -and $null -ne $p.Value) {
                    if ($p.Value -is [string]) { $finalText = $p.Value; break }
                    if ($p.Value.PSObject.Properties['text']) { $finalText = [string]$p.Value.text; break }
                    if ($p.Value.PSObject.Properties['content']) { $finalText = [string]$p.Value.content; break }
                }
            }
            $status = if ($parsed.PSObject.Properties['status'] -and $null -ne $parsed.status) { [string]$parsed.status } else { '' }
            $denied = @()
            if ($parsed.PSObject.Properties['denied_actions'] -and $null -ne $parsed.denied_actions) {
                foreach ($item in @($parsed.denied_actions)) {
                    if ($null -eq $item) { $denied += '(unnamed)'; continue }
                    if ($item -is [string]) { $denied += $item }
                    elseif ($item.PSObject.Properties['name'] -and $item.name) { $denied += [string]$item.name }
                    elseif ($item.PSObject.Properties['tool_name'] -and $item.tool_name) { $denied += [string]$item.tool_name }
                    elseif ($item.PSObject.Properties['tool'] -and $item.tool) { $denied += [string]$item.tool }
                    elseif ($item.PSObject.Properties['action'] -and $item.action) { $denied += [string]$item.action }
                    else { $denied += ($item | ConvertTo-Json -Compress) }
                }
            }
            if ($status -ne 'SUCCESS' -or $denied.Count -gt 0 -or $code -ne 0) {
                $deniedList = if ($denied.Count -gt 0) { $denied -join ', ' } else { 'none' }
                $shownStatus = if ($status) { $status } else { 'missing' }
                Write-Warning "agy finished with status='$shownStatus' (exit $code), denied_actions=[$deniedList]. Headless agy auto-denies shell commands; the brief should say 'use file tools only'. Raw JSON: $outPath"
                if ($finalText) { Write-Output $finalText }
                exit 1
            }
            if ($finalText) { Write-Output $finalText }
        }
        'review' {
            $codex = Find-Codex
            $outPath = Prepare-OutFile $(if ($Out) { $Out } else { '.trio/codex-review.md' })
            $fileList = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
            $hasFiles = $fileList.Count -gt 0
            $hasCriteria = -not [string]::IsNullOrWhiteSpace($Criteria)
            if (-not $hasFiles -and -not $hasCriteria -and (Test-GitChanges)) {
                Invoke-CodexRun $codex @('exec', 'review', '--uncommitted', '-o', $outPath) $outPath
            } else {
                $cwd = (Get-Location).ProviderPath
                $scopeText = if ($hasFiles) {
                    "Review these files: $($fileList -join ', ')."
                } else {
                    'Review the uncommitted changes in this repository (use git status and git diff, including untracked files).'
                }
                $criteriaPart = if ($hasCriteria) { " Acceptance criteria: $($Criteria.Trim().TrimEnd('.'))." } else { '' }
                $reviewPrompt = "$scopeText$criteriaPart Focus on bugs, edge cases and security issues. Short bulleted findings, most severe first, each with file:line. Say NO ISSUES if none. Do not edit anything."
                Invoke-CodexRun $codex @('exec', '-s', 'read-only', '--skip-git-repo-check', '--ephemeral', '-C', $cwd, '-o', $outPath, $reviewPrompt) $outPath
            }
        }
        'fix' {
            if (-not $Bug) { throw 'fix requires -Bug "<text>".' }
            $codex = Find-Codex
            $outPath = Prepare-OutFile $(if ($Out) { $Out } else { '.trio/codex-fix.md' })
            $cwd = (Get-Location).ProviderPath
            $reproPart = if ($Repro) { " Repro: $Repro." } else { '' }
            $triedPart = if ($Tried) { " What was already tried: $Tried." } else { '' }
            $fixPrompt = "Bug: $Bug.$reproPart$triedPart Find the root cause and fix it with the smallest change. $SafetyRule Reply with root cause, files changed, and how you verified."
            Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '-C', $cwd, '-o', $outPath, $fixPrompt) $outPath
        }
        'image' {
            if (-not $Prompt) { throw 'image requires -Prompt "<text>".' }
            if (-not $Name) { throw 'image requires -Name <file.png>.' }
            $codex = Find-Codex
            $outDirPath = Resolve-FullPath $OutDir
            Ensure-Dir $outDirPath
            $outPath = Prepare-OutFile $(if ($Out) { $Out } else { '.trio/codex-img.md' })
            $imgPrompt = "Generate one image: $Prompt. $SafetyRule Save it in the current folder as $Name. Reply with the file path and pixel size."
            Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '--ephemeral', '-C', $outDirPath, '-o', $outPath, $imgPrompt) $outPath
        }
        default {
            Show-Usage
            throw "Unknown subcommand: $Command"
        }
    }
} catch {
    Write-Error $_.Exception.Message
    exit 1
}
