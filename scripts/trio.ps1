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
    [Parameter(Position = 1)]
    [string]$Action,

    [string]$Brief,
    [string]$Conversation,
    [string]$Effort,
    [string]$Model,
    [ValidateSet('', 'low', 'medium', 'high', 'xhigh')]
    [string]$CodexEffort = '',
    [string]$CodexModel = '',
    [string]$Out,

    [string]$TextFrom,
    [string]$Url,

    [string[]]$Files,
    [string]$Criteria,

    [string]$Bug,
    [string]$Repro,
    [string]$Tried,

    [string]$Prompt,
    [string]$Name,
    [string]$OutDir = '.trio/images',

    [string]$Job,
    [ValidateSet('', 'agy', 'codex')]
    [string]$Tool = '',
    [ValidateSet('', 'auto', 'ask', 'manual')]
    [string]$Handoff = '',
    [ValidateSet('', 'suggest', 'off')]
    [string]$Swarm = '',
    [switch]$Lock,
    [switch]$Unlock,
    [string]$From,
    [string[]]$Candidates
)

$PSNativeCommandUseErrorActionPreference = $false

function Show-Usage {
    $lines = @(
        'Usage: pwsh -File scripts/trio.ps1 <subcommand> [options]',
        '',
        'Subcommands:',
        '  build  -Brief <file> [-Conversation <id>] [-Model <agy model>] [-Effort high] [-CodexModel <m>] [-Out <file>]   agy or Codex, per settings',
        '  review [-Files a,b] [-Criteria "<text>"] [-CodexEffort medium] [-Out <file>]',
        '  fix    -Bug "<text>" [-Repro "<cmd>"] [-Tried "<text>"] [-CodexEffort high] [-Out <file>]',
        '  image  -Prompt "<text>" -Name <file.png> [-OutDir <dir>] [-CodexEffort low] [-Out <file>]',
        '  check  [-Files a,b] [-TextFrom <brief.md>] [-Out <file>]   free script checks, no AI',
        '  test   [-Files a,b] [-TextFrom <brief.md>] [-Url <local url>] [-Out <file>]   check, then Codex smoke test (only if check passes)',
        '  models                                   show the model for each job',
        '  models set [-Job <job>] [-CodexModel <m>] [-CodexEffort <e>] [-Model <agy model>] [-Effort <e>] [-Lock|-Unlock] [-Tool agy|codex] [-Handoff auto|ask|manual] [-Swarm suggest|off]',
        '  models detect [-Candidates m1,m2] [-Out <file>]   what is installed and which models work',
        '  models save -From <file>                 save a researched choice (keeps locked jobs)',
        '',
        '  Models per job come from trio.models.json and $HOME\.trio\models.json. Show them with: models',
        '',
        '  List agy models with: agy models',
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
    throw 'Antigravity CLI (agy) was not found on PATH or at $env:LOCALAPPDATA\agy\bin\agy.exe. Install Antigravity from https://antigravity.google and sign in once by running agy. Or let Codex build: pwsh scripts/trio.ps1 models set -Job build -Tool codex -CodexModel <model>'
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

$script:JobNames = @('build', 'review', 'test', 'image', 'fix')
$script:HandoffModes = @('auto', 'ask', 'manual')
$script:SwarmModes = @('suggest', 'off')
$script:WarnedConfigPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
$script:WarnedHandoffPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
$script:WarnedSwarmPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)

function Read-JsonObject([string]$FilePath) {
    $raw = Get-Content -LiteralPath $FilePath -Raw -ErrorAction Stop
    if ([string]::IsNullOrWhiteSpace($raw)) {
        throw 'File is empty.'
    }
    $obj = $raw | ConvertFrom-Json -ErrorAction Stop
    if ($obj -isnot [PSCustomObject]) {
        throw 'Expected a JSON object.'
    }
    return $obj
}

function ConvertTo-JobEntry($Source, [string]$Origin, $Base = $null) {
    $has = { param([string]$PropName) $null -ne $Source -and $null -ne $Source.PSObject.Properties[$PropName] }
    $getStr = {
        param([string]$PropName, [string]$DefaultValue)
        if (& $has $PropName) {
            $val = $Source.PSObject.Properties[$PropName].Value
            if ($null -eq $val) { return '' }
            return [string]$val
        }
        return $DefaultValue
    }
    $baseTool = if ($Base) { [string]$Base.tool } else { '' }
    $toolVal = & $getStr 'tool' $baseTool
    if ([string]::IsNullOrWhiteSpace($toolVal)) { $toolVal = $baseTool }
    # A field missing from the override keeps the base value, so {"effort":"low"} only changes effort.
    $modelVal = & $getStr 'model' $(if ($Base) { [string]$Base.model } else { '' })
    $effortVal = & $getStr 'effort' $(if ($Base) { [string]$Base.effort } else { '' })
    $reasonVal = & $getStr 'reason' $(if ($Base) { [string]$Base.reason } else { '' })
    $lockedVal = if ((& $has 'locked') -and $null -ne $Source.PSObject.Properties['locked'].Value) {
        [bool]$Source.PSObject.Properties['locked'].Value
    } elseif ($Base) {
        [bool]$Base.locked
    } else {
        $false
    }
    return [PSCustomObject]@{
        tool   = $toolVal
        model  = $modelVal
        effort = $effortVal
        locked = $lockedVal
        reason = $reasonVal
        origin = $Origin
    }
}

function Get-ModelConfig {
    $repoPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\trio.models.json'))
    # TRIO_HOME moves the personal settings folder (used for tests); default is $HOME\.trio.
    $userDir = if ($env:TRIO_HOME) { $env:TRIO_HOME } else { Join-Path $HOME '.trio' }
    $userPath = Join-Path $userDir 'models.json'

    $schemaVersion = 1
    $checked = '2026-12-03'
    $sources = @(
        'https://artificialanalysis.ai/agents/coding-agents',
        'https://developers.openai.com/codex/models'
    )
    $plans = [PSCustomObject]@{ claude = ''; chatgpt = ''; google = '' }
    $handoff = 'ask'
    $swarm = 'suggest'
    $remindedOn = ''
    $hasUserFile = $false

    $jobs = @{
        build  = [PSCustomObject]@{ tool = 'agy';   model = 'gemini-pro-orchestrator-neon'; effort = '';       locked = $false; reason = 'Orchestrator: Neon plans, Hydrogen writes the code, both on XHigh (set in agy /model). Runs on the Google quota.'; origin = 'default' }
        review = [PSCustomObject]@{ tool = 'codex'; model = 'gpt-6.2-sol';                  effort = 'medium'; locked = $false; reason = 'Everyday coding model, cheaper per token than Astra. Medium is enough for a review.'; origin = 'default' }
        test   = [PSCustomObject]@{ tool = 'codex'; model = 'gpt-6.2-sol';                  effort = 'low';    locked = $false; reason = 'Runs a script and reads files; little thinking needed.'; origin = 'default' }
        image  = [PSCustomObject]@{ tool = 'codex'; model = 'gpt-6.2-sol';                  effort = 'low';    locked = $false; reason = 'The image tool does the drawing; the chat model only writes the prompt.'; origin = 'default' }
        fix    = [PSCustomObject]@{ tool = 'codex'; model = 'gpt-6.2-astra';                effort = 'high';   locked = $false; reason = 'Hard bugs across files. Used rarely, so the higher cost is fine.'; origin = 'default' }
    }

    if (Test-Path -LiteralPath $repoPath -PathType Leaf) {
        try {
            $repoData = Read-JsonObject $repoPath
            if ($null -ne $repoData.PSObject.Properties['schemaVersion'] -and $null -ne $repoData.schemaVersion) {
                $schemaVersion = [int]$repoData.schemaVersion
            }
            if ($null -ne $repoData.PSObject.Properties['checked'] -and $null -ne $repoData.checked) {
                $checked = [string]$repoData.checked
            }
            if ($null -ne $repoData.PSObject.Properties['sources'] -and $null -ne $repoData.sources) {
                $sources = [string[]]@($repoData.sources | ForEach-Object { [string]$_ })
            }
            if ($null -ne $repoData.PSObject.Properties['plans'] -and $repoData.plans -is [PSCustomObject]) {
                $plans = $repoData.plans
            }
            if ($null -ne $repoData.PSObject.Properties['handoff']) {
                $rawHandoff = $repoData.handoff
                $h = if ($rawHandoff -is [string]) { $rawHandoff.Trim().ToLowerInvariant() } else { '' }
                if ($h -in $script:HandoffModes) {
                    $handoff = $h
                } elseif ($script:WarnedHandoffPaths.Add($repoPath)) {
                    Write-Warning "Invalid handoff '$rawHandoff' in model config '$repoPath'; expected one of: $($script:HandoffModes -join ', '). Keeping '$handoff'."
                }
            }
            if ($null -ne $repoData.PSObject.Properties['swarm']) {
                $rawSwarm = $repoData.swarm
                $s = if ($rawSwarm -is [string]) { $rawSwarm.Trim().ToLowerInvariant() } else { '' }
                if ($s -in $script:SwarmModes) {
                    $swarm = $s
                } elseif ($script:WarnedSwarmPaths.Add($repoPath)) {
                    Write-Warning "Invalid swarm '$rawSwarm' in model config '$repoPath'; expected one of: $($script:SwarmModes -join ', '). Keeping '$swarm'."
                }
            }
            if ($null -ne $repoData.PSObject.Properties['jobs'] -and $repoData.jobs -is [PSCustomObject]) {
                foreach ($prop in $repoData.jobs.PSObject.Properties) {
                    if ($prop.Value -isnot [PSCustomObject]) { continue }
                    $k = $prop.Name.ToLowerInvariant()
                    $base = if ($jobs.ContainsKey($k)) { $jobs[$k] } else { $null }
                    $jobs[$k] = ConvertTo-JobEntry $prop.Value 'default' $base
                }
            }
        } catch {
            $errOneLine = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
            if ($script:WarnedConfigPaths.Add($repoPath)) {
                Write-Warning "Invalid JSON in model config '$repoPath': $errOneLine"
            }
        }
    }

    if (Test-Path -LiteralPath $userPath -PathType Leaf) {
        try {
            $userData = Read-JsonObject $userPath
            $hasUserFile = $true
            if ($null -ne $userData.PSObject.Properties['schemaVersion'] -and $null -ne $userData.schemaVersion) {
                $schemaVersion = [int]$userData.schemaVersion
            }
            if ($null -ne $userData.PSObject.Properties['checked'] -and $null -ne $userData.checked) {
                $checked = [string]$userData.checked
            }
            if ($null -ne $userData.PSObject.Properties['sources'] -and $null -ne $userData.sources) {
                $sources = [string[]]@($userData.sources | ForEach-Object { [string]$_ })
            }
            if ($null -ne $userData.PSObject.Properties['plans'] -and $userData.plans -is [PSCustomObject]) {
                $plans = $userData.plans
            }
            if ($null -ne $userData.PSObject.Properties['handoff']) {
                $rawHandoff = $userData.handoff
                $h = if ($rawHandoff -is [string]) { $rawHandoff.Trim().ToLowerInvariant() } else { '' }
                if ($h -in $script:HandoffModes) {
                    $handoff = $h
                } elseif ($script:WarnedHandoffPaths.Add($userPath)) {
                    Write-Warning "Invalid handoff '$rawHandoff' in model config '$userPath'; expected one of: $($script:HandoffModes -join ', '). Keeping '$handoff'."
                }
            }
            if ($null -ne $userData.PSObject.Properties['swarm']) {
                $rawSwarm = $userData.swarm
                $s = if ($rawSwarm -is [string]) { $rawSwarm.Trim().ToLowerInvariant() } else { '' }
                if ($s -in $script:SwarmModes) {
                    $swarm = $s
                } elseif ($script:WarnedSwarmPaths.Add($userPath)) {
                    Write-Warning "Invalid swarm '$rawSwarm' in model config '$userPath'; expected one of: $($script:SwarmModes -join ', '). Keeping '$swarm'."
                }
            }
            if ($null -ne $userData.PSObject.Properties['remindedOn'] -and $null -ne $userData.remindedOn) {
                $remindedOn = [string]$userData.remindedOn
            }
            if ($null -ne $userData.PSObject.Properties['jobs'] -and $userData.jobs -is [PSCustomObject]) {
                foreach ($prop in $userData.jobs.PSObject.Properties) {
                    if ($prop.Value -isnot [PSCustomObject]) { continue }
                    $k = $prop.Name.ToLowerInvariant()
                    $base = if ($jobs.ContainsKey($k)) { $jobs[$k] } else { $null }
                    $jobs[$k] = ConvertTo-JobEntry $prop.Value 'user' $base
                }
            }
        } catch {
            $errOneLine = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
            if ($script:WarnedConfigPaths.Add($userPath)) {
                Write-Warning "Invalid JSON in model config '$userPath': $errOneLine"
            }
        }
    }

    return [PSCustomObject]@{
        SchemaVersion = $schemaVersion
        Jobs          = $jobs
        Checked       = $checked
        Sources       = $sources
        Plans         = $plans
        Handoff       = $handoff
        Swarm         = $swarm
        RemindedOn    = $remindedOn
        UserPath      = $userPath
        HasUserFile   = $hasUserFile
    }
}

function Save-ModelConfig($Config) {
    $parent = Split-Path -Parent $Config.UserPath
    if ($parent) { Ensure-Dir $parent }
    $jobsOut = [ordered]@{}
    $orderedKeys = @($script:JobNames) + @($Config.Jobs.Keys | Where-Object { $_ -notin $script:JobNames } | Sort-Object)
    foreach ($jobName in $orderedKeys) {
        if (-not $Config.Jobs.ContainsKey($jobName)) { continue }
        $j = $Config.Jobs[$jobName]
        $jobsOut[$jobName] = [ordered]@{
            tool   = [string]$j.tool
            model  = [string]$j.model
            effort = [string]$j.effort
            locked = [bool]$j.locked
            reason = [string]$j.reason
        }
    }
    $sourcesOut = if ($null -ne $Config.Sources) {
        [string[]]@($Config.Sources | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ })
    } else {
        [string[]]@()
    }
    $plansOut = if ($null -ne $Config.Plans) {
        $Config.Plans
    } else {
        [PSCustomObject]@{ claude = ''; chatgpt = ''; google = '' }
    }
    $handoffOut = if ($null -ne $Config.PSObject.Properties['Handoff'] -and $Config.Handoff -is [string] -and $Config.Handoff.Trim().ToLowerInvariant() -in $script:HandoffModes) {
        $Config.Handoff.Trim().ToLowerInvariant()
    } else {
        'ask'
    }
    $swarmOut = if ($null -ne $Config.PSObject.Properties['Swarm'] -and $Config.Swarm -is [string] -and $Config.Swarm.Trim().ToLowerInvariant() -in $script:SwarmModes) {
        $Config.Swarm.Trim().ToLowerInvariant()
    } else {
        'suggest'
    }
    $payload = [ordered]@{
        schemaVersion = if ($Config.SchemaVersion) { [int]$Config.SchemaVersion } else { 1 }
        checked       = [string]$Config.Checked
        sources       = $sourcesOut
        plans         = $plansOut
        handoff       = $handoffOut
        swarm         = $swarmOut
        jobs          = $jobsOut
    }
    if (-not [string]::IsNullOrWhiteSpace($Config.RemindedOn)) {
        $payload['remindedOn'] = [string]$Config.RemindedOn
    }
    $json = $payload | ConvertTo-Json -Depth 10
    Set-Content -LiteralPath $Config.UserPath -Value $json -Encoding utf8 -ErrorAction Stop
}

function Write-ModelTable($Config) {
    $headers = @('Job', 'Tool', 'Model', 'Effort', 'Locked', 'From')
    $rows = [System.Collections.Generic.List[hashtable]]::new()
    $orderedKeys = @($script:JobNames) + @($Config.Jobs.Keys | Where-Object { $_ -notin $script:JobNames } | Sort-Object)
    foreach ($jobName in $orderedKeys) {
        if (-not $Config.Jobs.ContainsKey($jobName)) { continue }
        $j = $Config.Jobs[$jobName]
        $rows.Add(@{
            Job    = $jobName
            Tool   = [string]$j.tool
            Model  = [string]$j.model
            Effort = [string]$j.effort
            Locked = if ($j.locked) { 'true' } else { 'false' }
            From   = [string]$j.origin
        })
    }
    $widths = @{}
    foreach ($h in $headers) {
        $max = $h.Length
        foreach ($r in $rows) {
            if ($r[$h].Length -gt $max) { $max = $r[$h].Length }
        }
        $widths[$h] = $max
    }
    $lines = [System.Collections.Generic.List[string]]::new()
    $lines.Add((($headers | ForEach-Object { $_.PadRight($widths[$_]) }) -join '  ').TrimEnd())
    $lines.Add((($headers | ForEach-Object { ('-' * $widths[$_]) }) -join '  ').TrimEnd())
    foreach ($r in $rows) {
        $lines.Add((($headers | ForEach-Object { $r[$_].PadRight($widths[$_]) }) -join '  ').TrimEnd())
    }
    $lines.Add('')
    $lines.Add("Checked: $($Config.Checked)")
    $lines.Add("Hand-off: $($Config.Handoff) (auto = new code goes to the build tool, ask = Claude asks each time, manual = only when you say so)")
    $lines.Add("Swarm: $($Config.Swarm) (suggest = Claude suggests agy /swarm for big tasks that split cleanly, off = never)")
    if (Test-Path -LiteralPath $Config.UserPath) {
        if (-not $Config.HasUserFile) { $lines.Add("Your settings file $($Config.UserPath) could not be read, so these are the repo defaults. Fix it or run setup again.") }
    } elseif (-not $Config.HasUserFile) {
        $lines.Add('No personal settings yet: these are the repo defaults. Run setup with the trio-setup skill.')
    }
    Write-Output ($lines -join [Environment]::NewLine)
}

function Test-ModelAge {
    $cfg = Get-ModelConfig
    if (-not $cfg.HasUserFile) { return }
    if ([string]::IsNullOrWhiteSpace($cfg.Checked)) { return }
    $today = (Get-Date).Date
    $checkedDate = [datetime]::MinValue
    if (-not [datetime]::TryParseExact($cfg.Checked.Trim(), 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$checkedDate)) {
        return
    }
    if (($today - $checkedDate.Date).TotalDays -le 30) { return }
    if (-not [string]::IsNullOrWhiteSpace($cfg.RemindedOn)) {
        $remindedDate = [datetime]::MinValue
        if ([datetime]::TryParseExact($cfg.RemindedOn.Trim(), 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$remindedDate)) {
            if (($today - $remindedDate.Date).TotalDays -le 30) { return }
        }
    }
    Write-Warning "Your model choices were last checked on $($cfg.Checked). Ask Claude to run a model refresh (trio-setup skill), or ignore this until next month."
    $todayStr = $today.ToString('yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
    try {
        $rawUser = Read-JsonObject $cfg.UserPath
        Add-Member -InputObject $rawUser -NotePropertyName 'remindedOn' -NotePropertyValue $todayStr -Force
        $json = $rawUser | ConvertTo-Json -Depth 10
        Set-Content -LiteralPath $cfg.UserPath -Value $json -Encoding utf8 -ErrorAction Stop
    } catch {
        $errOneLine = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
        Write-Warning "Could not update remindedOn in '$($cfg.UserPath)': $errOneLine"
    }
}

function Invoke-CodexRun([string]$CodexExe, [string[]]$CodexArgs, [string]$OutPath) {
    $logPath = "$OutPath.log"
    $existedBefore = Test-Path -LiteralPath $OutPath
    $beforeTime = if ($existedBefore) { (Get-Item -LiteralPath $OutPath).LastWriteTimeUtc } else { $null }
    # Per-subcommand defaults from model config; -CodexModel / -CodexEffort override them.
    $jobCfg = (Get-ModelConfig).Jobs[$Command.ToLowerInvariant()]
    $useModel = if ($CodexModel) { $CodexModel } elseif ($jobCfg -and $jobCfg.model) { [string]$jobCfg.model } else { '' }
    $useEffort = if ($CodexEffort) { $CodexEffort } elseif ($jobCfg -and $jobCfg.effort) { [string]$jobCfg.effort } else { '' }
    $prefix = @()
    if ($useModel) { $prefix += @('-m', $useModel) }
    if ($useEffort) { $prefix += @('-c', "model_reasoning_effort=`"$useEffort`"") }
    # Model and effort go right after 'exec' (before 'review' when present).
    $CodexArgs = @($CodexArgs[0]) + $prefix + @($CodexArgs[1..($CodexArgs.Count - 1)])
    & $CodexExe @CodexArgs *> $logPath
    $code = $LASTEXITCODE
    $wasUpdated = (Test-Path -LiteralPath $OutPath) -and (-not $existedBefore -or (Get-Item -LiteralPath $OutPath).LastWriteTimeUtc -gt $beforeTime)
    if ($code -ne 0 -or -not $wasUpdated) {
        throw "Codex failed (exit code: $code, output updated: $wasUpdated). Console log: $logPath"
    }
    Write-Output (Get-Content -LiteralPath $OutPath -Raw)
}

function Get-CheckFiles {
    $list = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    if ($list.Count -gt 0) { return $list }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return @() }
    $lines = @(& git status --porcelain -uall 2>$null)
    if ($LASTEXITCODE -ne 0) { return @() }
    return @($lines | Where-Object { $_ -and $_.Substring(0, 2) -notmatch 'D' } |
        ForEach-Object { $_.Substring(3).Trim('"') -replace '^.* -> ', '' })
}

function ConvertTo-PlainText([string]$Value) {
    $t = $Value -replace '\\n', ' ' -replace '[\r\n\t]', ' ' -replace '\*\*|`', ''
    return ($t -replace '\s+', ' ').Trim().ToLowerInvariant()
}

function Get-DeckStrings($Node) {
    # Visible strings in a JSON tree: values under "text", "cells", "label" and "caption" keys.
    $found = [System.Collections.Generic.List[string]]::new()
    $walk = {
        param($n, [bool]$take)
        if ($null -eq $n) { return }
        if ($n -is [string]) { if ($take) { $found.Add($n) }; return }
        if ($n -is [System.Collections.IEnumerable]) { foreach ($i in $n) { & $walk $i $take }; return }
        if ($n -is [psobject] -and $n.PSObject.Properties.Count -gt 0 -and $n -isnot [ValueType]) {
            # Only the property itself decides, so a run's "color" or "href" is never taken as text.
            foreach ($p in $n.PSObject.Properties) {
                & $walk $p.Value ($p.Name -in @('text', 'cells', 'label', 'caption'))
            }
        }
    }
    & $walk $Node $false
    return $found
}

function Invoke-Check {
    # Free, script-only checks. Returns report lines; sets $script:CheckFailed.
    $script:CheckFailed = $false
    $report = [System.Collections.Generic.List[string]]::new()
    $fail = { param($msg) $report.Add("FAIL $msg"); $script:CheckFailed = $true }
    $files = @(Get-CheckFiles | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
    if ($files.Count -eq 0) { $report.Add('WARN no files to check (pass -Files, or run inside a git repo with changes)') }
    $brief = $null
    if ($TextFrom) {
        if (-not (Test-Path -LiteralPath $TextFrom)) { throw "Text file not found: $TextFrom" }
        $briefRaw = Get-Content -LiteralPath $TextFrom -Raw
        $brief = ConvertTo-PlainText $briefRaw
    }
    $node = Get-Command node -ErrorAction SilentlyContinue
    foreach ($f in $files) {
        $ext = [System.IO.Path]::GetExtension($f).ToLowerInvariant()
        $content = Get-Content -LiteralPath $f -Raw -ErrorAction SilentlyContinue
        if ($null -eq $content) { continue }
        if ($ext -in @('.png', '.jpg', '.jpeg', '.webp', '.gif', '.woff2', '.ico')) { continue }
        $n = 0
        foreach ($line in ($content -split "`n")) {
            $n++
            # Skips [TODO written as code (after a backtick or backslash) and lines marked trio-check:ignore.
            if ($line -match '(?<![`\\])\[TODO' -and $line -notmatch 'trio-check:ignore') { & $fail "${f}:$n unfinished TODO marker: $($line.Trim())" }
        }
        if ($ext -eq '.json') {
            try { $json = $content | ConvertFrom-Json -Depth 100 -ErrorAction Stop }
            catch { & $fail "${f}: invalid JSON: $($_.Exception.Message)"; continue }
            if ($brief) {
                # Line by line, so a list the brief writes inline can be split into paragraphs.
                $lines = Get-DeckStrings $json | ForEach-Object { $_ -split '\r?\n|\\n' } | Select-Object -Unique
                foreach ($s in $lines) {
                    $plain = ConvertTo-PlainText $s
                    if ($plain -notmatch '\p{L}' -or $plain.Length -le 2) { continue }
                    if (-not $brief.Contains($plain)) { & $fail "${f}: text not in $(Split-Path -Leaf $TextFrom): `"$($s.Trim())`"" }
                }
            }
        }
        if ($ext -in @('.js', '.mjs') -and $node) {
            $out = (& $node.Source --check $f 2>&1) -join ' '
            if ($LASTEXITCODE -ne 0) { & $fail "${f}: syntax error: $out" }
        }
        if ($brief) {
            # Every link target must come from the brief: catches invented emails and domains.
            foreach ($m in [regex]::Matches($content, '(https?://[^\s"''<>)\]]+|mailto:[^\s"''<>)\]]+)')) {
                $link = $m.Value.TrimEnd('.', ',', ';')
                if (-not $briefRaw.Contains($link)) { & $fail "${f}: link not in $(Split-Path -Leaf $TextFrom): $link" }
            }
        }
    }
    $summary = if ($script:CheckFailed) { 'CHECK FAILED' } else { 'CHECK PASSED' }
    $report.Insert(0, "$summary ($($files.Count) files)")
    return $report
}

$SafetyRule = 'Do not commit, push, deploy or delete files.'
$AgyFooter = @'
You are running headless: shell commands will be denied. Use only file read/write/edit tools. Do not commit, push, deploy or delete files.
Facts: use only the facts and the exact text given in this brief. If a fact, name, number, link or piece of text you need is missing, write `[TODO: what is missing]` in its place. Never invent one.
Honesty: you cannot run, build or test anything, so never say it works or is tested. End your reply with three lists: "Changed" (file: one line per change), "Not done" (anything from the brief you skipped or could not finish), and "Unverified" (what someone must still run or look at).
'@
$CodexBuildFooter = @'
Do not commit, push, deploy or delete files.
Facts: use only the facts and the exact text given in this brief. If a fact, name, number, link or piece of text you need is missing, write `[TODO: what is missing]` in its place. Never invent one.
Honesty: you may run commands to test your work. End your reply with three lists: "Changed" (file: one line per change), "Not done" (anything from the brief you skipped or could not finish), and "Tested" (each command you ran and its real result; write "nothing" if you ran none).
'@

try {
    switch ($Command.ToLowerInvariant()) {
        { $_ -in @('help', '-h', '--help', '') } {
            Show-Usage
            exit 0
        }
        'build' {
            Test-ModelAge
            if (-not $Brief) { throw 'build requires -Brief <file>.' }
            if (-not (Test-Path -LiteralPath $Brief)) { throw "Brief file not found: $Brief" }
            $buildJob = (Get-ModelConfig).Jobs['build']
            $buildTool = if ($buildJob -and $buildJob.tool) { ([string]$buildJob.tool).Trim().ToLowerInvariant() } else { '' }
            if ($buildTool -notin @('agy', 'codex')) {
                throw "Job 'build' tool must be agy or codex."
            }
            if ($buildTool -eq 'codex') {
                if ($PSBoundParameters.ContainsKey('Conversation') -or $PSBoundParameters.ContainsKey('Model') -or $PSBoundParameters.ContainsKey('Effort')) {
                    throw 'With Codex as builder use -CodexModel / -CodexEffort; -Conversation is agy only.'
                }
                $codex = Find-Codex
                # Start with a word, so a brief opening with '-' or '---' is not read as a Codex option.
                $briefText = "Brief:`n" + (Get-Content -LiteralPath $Brief -Raw -ErrorAction Stop).TrimEnd() + "`n`n$CodexBuildFooter"
                $outRel = if ($Out) { $Out } else { ".trio/build-$(Get-Date -Format 'yyyyMMdd-HHmmss').md" }
                $outPath = Prepare-OutFile $outRel
                $cwd = (Get-Location).ProviderPath
                Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '-C', $cwd, '-o', $outPath, $briefText) $outPath
            } else {
                $agy = Find-Agy
                $briefText = (Get-Content -LiteralPath $Brief -Raw -ErrorAction Stop).TrimEnd() + "`n`n$AgyFooter"
                $outRel = if ($Out) { $Out } else { ".trio/build-$(Get-Date -Format 'yyyyMMdd-HHmmss').json" }
                $outPath = Prepare-OutFile $outRel
                $useModel = if ($Model) { $Model } elseif ($buildJob -and $buildJob.model) { [string]$buildJob.model } else { '' }
                $useEffort = if ($Effort) { $Effort } elseif ($buildJob -and $buildJob.effort) { [string]$buildJob.effort } else { '' }
                $agyArgs = @('-p', $briefText, '--mode', 'accept-edits', '--output-format', 'json', '--print-timeout', '0')
                if ($Conversation) { $agyArgs += @('--conversation', $Conversation) }
                if ($useEffort) { $agyArgs += @('--effort', $useEffort) }
                if ($useModel) { $agyArgs += @('--model', $useModel) }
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
                    $hint = if ($denied.Count -gt 0) { " Headless agy auto-denies shell commands; the brief should say 'use file tools only'." } else { " See agy's error output above." }
                    Write-Warning "agy finished with status='$shownStatus' (exit $code), denied_actions=[$deniedList].$hint Raw JSON: $outPath"
                    if ($finalText) { Write-Output $finalText }
                    exit 1
                }
                if ($finalText) { Write-Output $finalText }
            }
        }
        'review' {
            Test-ModelAge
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
            Test-ModelAge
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
            Test-ModelAge
            if (-not $Prompt) { throw 'image requires -Prompt "<text>".' }
            if (-not $Name) { throw 'image requires -Name <file.png>.' }
            $codex = Find-Codex
            $outDirPath = Resolve-FullPath $OutDir
            Ensure-Dir $outDirPath
            $outPath = Prepare-OutFile $(if ($Out) { $Out } else { '.trio/codex-img.md' })
            $imgPrompt = "Generate one image: $Prompt. $SafetyRule Save it in the current folder as $Name. Reply with the file path and pixel size."
            Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '--ephemeral', '-C', $outDirPath, '-o', $outPath, $imgPrompt) $outPath
        }
        'check' {
            Test-ModelAge
            $report = Invoke-Check
            $text = $report -join [Environment]::NewLine
            if ($Out) { Set-Content -LiteralPath (Prepare-OutFile $Out) -Value $text -Encoding utf8 }
            Write-Output $text
            if ($script:CheckFailed) { exit 1 }
        }
        'test' {
            Test-ModelAge
            # The free script check runs here, not inside Codex: Codex's sandbox cannot start pwsh.
            # If it fails, stop before spending any GPT tokens.
            $report = Invoke-Check
            $reportText = $report -join [Environment]::NewLine
            if ($script:CheckFailed) {
                Write-Output $reportText
                Write-Output 'Script check failed, so Codex was not run. Fix these first.'
                exit 1
            }
            $codex = Find-Codex
            $outPath = Prepare-OutFile $(if ($Out) { $Out } else { '.trio/codex-test.md' })
            $cwd = (Get-Location).ProviderPath
            $checked = @(Get-CheckFiles) -join ', '
            # Headless Codex has no browser tool and cannot start pwsh, but it can run node.
            $urlPart = if ($Url) {
                " Use node (node -e with fetch, writing nothing to disk) to confirm that $Url and every module, stylesheet, font, image and JSON file the changed files import or reference return HTTP 200."
            } else { '' }
            $testPrompt = "A script check of the changed files ($checked) already passed: JSON valid, JS syntax valid, no TODO markers, all text and links taken from the brief.$urlPart Then read the changed files and look for errors a browser would hit at runtime: wrong import or asset paths, undefined names, missing DOM elements, handlers that are never attached. Do not edit, create or delete any files. Reply in at most 15 lines: first line PASS or FAIL, then the findings, most severe first, each with file:line."
            Invoke-CodexRun $codex @('exec', '-s', 'read-only', '--skip-git-repo-check', '--ephemeral', '-C', $cwd, '-o', $outPath, $testPrompt) $outPath
        }
        'models' {
            Test-ModelAge
            $sub = if ($Action) { $Action.Trim().ToLowerInvariant() } else { '' }
            switch ($sub) {
                { $_ -in @('', 'show') } {
                    $cfg = Get-ModelConfig
                    Write-ModelTable $cfg
                }
                'set' {
                    $hasJob = -not [string]::IsNullOrWhiteSpace($Job)
                    $hasHandoff = -not [string]::IsNullOrWhiteSpace($Handoff)
                    $hasSwarm = -not [string]::IsNullOrWhiteSpace($Swarm)
                    $hasTool = -not [string]::IsNullOrWhiteSpace($Tool)
                    if (-not $hasJob -and -not $hasHandoff -and -not $hasSwarm) {
                        throw 'models set needs -Job <job>, -Handoff <auto|ask|manual> or -Swarm <suggest|off>.'
                    }
                    $jobKey = ''
                    if ($hasJob) {
                        $jobKey = $Job.Trim().ToLowerInvariant()
                        if ($jobKey -notin $script:JobNames) {
                            throw "Unknown job '$Job'. Valid jobs: $($script:JobNames -join ', ')."
                        }
                        if ($hasTool -and $jobKey -ne 'build') {
                            throw 'Only the build job can change tool.'
                        }
                        if ($Lock -and $Unlock) {
                            throw 'Cannot specify both -Lock and -Unlock.'
                        }
                    } else {
                        if ($hasTool) {
                            throw 'Only the build job can change tool.'
                        }
                        if ($Lock -or $Unlock -or $PSBoundParameters.ContainsKey('Model') -or $PSBoundParameters.ContainsKey('Effort') -or $PSBoundParameters.ContainsKey('CodexModel') -or $PSBoundParameters.ContainsKey('CodexEffort')) {
                            throw 'Specify -Job <job> to change model, effort, or lock.'
                        }
                    }
                    $cfg = Get-ModelConfig
                    if ($hasJob) {
                        $target = $cfg.Jobs[$jobKey]
                        if ($jobKey -eq 'build') {
                            $oldTool = if ($target.tool) { ([string]$target.tool).Trim().ToLowerInvariant() } else { '' }
                            $effectiveTool = if ($hasTool) { $Tool.ToLowerInvariant() } else { $oldTool }
                            if ($effectiveTool -notin @('agy', 'codex')) {
                                throw "Job 'build' tool must be agy or codex."
                            }
                            if ($effectiveTool -eq 'agy') {
                                if ($PSBoundParameters.ContainsKey('CodexModel') -or $PSBoundParameters.ContainsKey('CodexEffort')) {
                                    throw "Job 'build' uses agy; pass -Model and/or -Effort instead of -CodexModel / -CodexEffort."
                                }
                            } else {
                                if ($PSBoundParameters.ContainsKey('Model') -or $PSBoundParameters.ContainsKey('Effort')) {
                                    throw "Job 'build' uses codex; pass -CodexModel and/or -CodexEffort."
                                }
                            }
                            $toolChanged = $hasTool -and ($effectiveTool -ne $oldTool)
                            if ($toolChanged) {
                                $target.tool = $effectiveTool
                                $target.model = ''
                                $target.effort = ''
                                $target.reason = 'Chosen by the user.'
                            }
                            if ($effectiveTool -eq 'agy') {
                                if ($PSBoundParameters.ContainsKey('Model')) { $target.model = $Model }
                                if ($PSBoundParameters.ContainsKey('Effort')) { $target.effort = $Effort }
                                $modelGiven = $PSBoundParameters.ContainsKey('Model') -and -not [string]::IsNullOrWhiteSpace($Model)
                                if ($toolChanged -and -not $modelGiven) {
                                    Write-Warning 'Build tool is now agy; set a model with: pwsh scripts/trio.ps1 models set -Job build -Model <model>'
                                }
                            } else {
                                if ($PSBoundParameters.ContainsKey('CodexModel')) { $target.model = $CodexModel }
                                if ($PSBoundParameters.ContainsKey('CodexEffort')) { $target.effort = $CodexEffort }
                                $modelGiven = $PSBoundParameters.ContainsKey('CodexModel') -and -not [string]::IsNullOrWhiteSpace($CodexModel)
                                if ($toolChanged -and -not $modelGiven) {
                                    Write-Warning 'Build tool is now codex; set a model with: pwsh scripts/trio.ps1 models set -Job build -CodexModel <model>'
                                }
                            }
                        } else {
                            if ($PSBoundParameters.ContainsKey('Model') -or $PSBoundParameters.ContainsKey('Effort')) {
                                throw "Job '$jobKey' uses codex; pass -CodexModel and/or -CodexEffort instead of -Model / -Effort."
                            }
                            if ($PSBoundParameters.ContainsKey('CodexModel')) { $target.model = $CodexModel }
                            if ($PSBoundParameters.ContainsKey('CodexEffort')) { $target.effort = $CodexEffort }
                        }
                        if ($Lock) { $target.locked = $true }
                        elseif ($Unlock) { $target.locked = $false }
                    }
                    if ($hasHandoff) {
                        $cfg.Handoff = $Handoff.ToLowerInvariant()
                    }
                    if ($hasSwarm) {
                        $cfg.Swarm = $Swarm.ToLowerInvariant()
                    }
                    Save-ModelConfig $cfg
                    Write-ModelTable (Get-ModelConfig)
                }
                'detect' {
                    $cfg = Get-ModelConfig
                    $todayStr = (Get-Date).ToString('yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)

                    $agyExe = $null
                    try { $agyExe = Find-Agy } catch { $agyExe = $null }
                    $agyInstalled = $null -ne $agyExe
                    $agyModels = [System.Collections.Generic.List[string]]::new()
                    if ($agyInstalled) {
                        try {
                            $rawLines = @(& $agyExe models 2>$null)
                            if ($LASTEXITCODE -eq 0) {
                                foreach ($line in $rawLines) {
                                    foreach ($part in (([string]$line) -split '\r?\n')) {
                                        $trimmed = $part.Trim()
                                        if ($trimmed.Length -gt 0) { $agyModels.Add($trimmed) }
                                    }
                                }
                            }
                        } catch {
                            # Keep installed = $true with empty models list if invocation fails.
                        }
                    }

                    $codexExe = $null
                    try { $codexExe = Find-Codex } catch { $codexExe = $null }
                    $codexInstalled = $null -ne $codexExe
                    $probes = [System.Collections.Generic.List[object]]::new()
                    if ($codexInstalled) {
                        $seen = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
                        $candidateList = [System.Collections.Generic.List[string]]::new()
                        $orderedKeys = @($script:JobNames) + @($cfg.Jobs.Keys | Where-Object { $_ -notin $script:JobNames } | Sort-Object)
                        foreach ($k in $orderedKeys) {
                            if (-not $cfg.Jobs.ContainsKey($k)) { continue }
                            $j = $cfg.Jobs[$k]
                            if (([string]$j.tool).Trim() -eq 'codex' -and -not [string]::IsNullOrWhiteSpace($j.model)) {
                                $m = ([string]$j.model).Trim()
                                if ($seen.Add($m)) { $candidateList.Add($m) }
                            }
                        }
                        $extraCandidates = if ($Candidates) {
                            @($Candidates | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
                        } else {
                            @()
                        }
                        foreach ($m in $extraCandidates) {
                            if ($seen.Add($m)) { $candidateList.Add($m) }
                        }

                        $trioDir = Resolve-FullPath '.trio'
                        Ensure-Dir $trioDir
                        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
                        $idx = 0
                        foreach ($candidate in $candidateList) {
                            $idx++
                            $safeName = $candidate -replace '[^a-zA-Z0-9._-]', '_'
                            $probeOut = Join-Path $trioDir "probe-$stamp-$idx-$safeName.txt"
                            $probeLog = "$probeOut.log"
                            $works = $false
                            try {
                                & $codexExe exec -m $candidate -c 'model_reasoning_effort="low"' -s read-only --skip-git-repo-check --ephemeral -o $probeOut 'Reply with OK' *> $probeLog
                                $code = $LASTEXITCODE
                                if ($code -eq 0 -and (Test-Path -LiteralPath $probeOut -PathType Leaf)) {
                                    $probeText = Get-Content -LiteralPath $probeOut -Raw -ErrorAction SilentlyContinue
                                    if ($null -ne $probeText -and $probeText.Trim().Trim('.', '"', '`') -ceq 'OK') {
                                        $works = $true
                                    }
                                }
                            } catch {
                                $works = $false
                            }
                            $probes.Add([ordered]@{
                                model = $candidate
                                works = $works
                            })
                        }
                    }

                    $result = [ordered]@{
                        date  = $todayStr
                        agy   = [ordered]@{
                            installed = $agyInstalled
                            models    = [string[]]$agyModels.ToArray()
                        }
                        codex = [ordered]@{
                            installed = $codexInstalled
                            probes    = [object[]]$probes.ToArray()
                        }
                    }
                    $outRel = if ($Out) { $Out } else { '.trio/detected.json' }
                    $outPath = Prepare-OutFile $outRel
                    $json = $result | ConvertTo-Json -Depth 10
                    Set-Content -LiteralPath $outPath -Value $json -Encoding utf8 -ErrorAction Stop
                    Write-Output $json
                }
                'save' {
                    if ([string]::IsNullOrWhiteSpace($From)) {
                        throw 'models save requires -From <file>.'
                    }
                    if (-not (Test-Path -LiteralPath $From -PathType Leaf)) {
                        throw "Model choices file not found: $From"
                    }
                    try {
                        $incoming = Read-JsonObject $From
                    } catch {
                        throw "Invalid JSON in '$From': $($_.Exception.Message)"
                    }
                    $cfg = Get-ModelConfig
                    if ($null -ne $incoming.PSObject.Properties['jobs'] -and $null -ne $incoming.jobs) {
                        if ($incoming.jobs -isnot [PSCustomObject]) {
                            throw "Invalid 'jobs' object in '$From'."
                        }
                        foreach ($prop in $incoming.jobs.PSObject.Properties) {
                            $jobKey = $prop.Name.ToLowerInvariant()
                            if ($jobKey -notin $script:JobNames) {
                                throw "Unknown job '$($prop.Name)' in '$From'. Valid jobs: $($script:JobNames -join ', ')."
                            }
                            if ($prop.Value -isnot [PSCustomObject]) {
                                throw "Invalid job entry for '$($prop.Name)' in '$From'."
                            }
                            if ($cfg.Jobs[$jobKey].locked) {
                                Write-Output "Kept locked job: $jobKey"
                                continue
                            }
                            $cfg.Jobs[$jobKey] = ConvertTo-JobEntry $prop.Value 'user' $cfg.Jobs[$jobKey]
                        }
                    }
                    $cfg.Checked = (Get-Date).ToString('yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
                    if ($null -ne $incoming.PSObject.Properties['plans'] -and $incoming.plans -is [PSCustomObject]) {
                        $cfg.Plans = $incoming.plans
                    }
                    if ($null -ne $incoming.PSObject.Properties['handoff']) {
                        $rawHandoff = $incoming.handoff
                        $h = if ($rawHandoff -is [string]) { $rawHandoff.Trim().ToLowerInvariant() } else { '' }
                        if ($h -in $script:HandoffModes) {
                            $cfg.Handoff = $h
                        } else {
                            Write-Warning "Invalid handoff '$rawHandoff' in '$From'; expected one of: $($script:HandoffModes -join ', '). Keeping '$($cfg.Handoff)'."
                        }
                    }
                    if ($null -ne $incoming.PSObject.Properties['swarm']) {
                        $rawSwarm = $incoming.swarm
                        $s = if ($rawSwarm -is [string]) { $rawSwarm.Trim().ToLowerInvariant() } else { '' }
                        if ($s -in $script:SwarmModes) {
                            $cfg.Swarm = $s
                        } else {
                            Write-Warning "Invalid swarm '$rawSwarm' in '$From'; expected one of: $($script:SwarmModes -join ', '). Keeping '$($cfg.Swarm)'."
                        }
                    }
                    if ($null -ne $incoming.PSObject.Properties['sources'] -and $null -ne $incoming.sources) {
                        $cfg.Sources = [string[]]@($incoming.sources | ForEach-Object { [string]$_ })
                    }
                    $cfg.RemindedOn = ''
                    Save-ModelConfig $cfg
                    Write-ModelTable (Get-ModelConfig)
                }
                default {
                    throw "Unknown models action: $Action. Valid actions: set, detect, save (or omit to show current models)."
                }
            }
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
