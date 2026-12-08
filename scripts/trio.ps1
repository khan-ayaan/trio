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
    [ValidateSet('', 'agy', 'codex', 'claude', 'agy-swarm')]
    [string]$Tool = '',
    [ValidateSet('', 'auto', 'ask', 'manual')]
    [string]$Handoff = '',
    [ValidateSet('', 'suggest', 'off')]
    [string]$Swarm = '',
    [switch]$Lock,
    [switch]$Unlock,
    [string]$From,
    [string[]]$Candidates,

    [string]$Note,
    [string]$Evidence,
    [ValidateSet('', 'running', 'done', 'failed')]
    [string]$State = '',
    [string]$Id,
    [switch]$Open,
    [switch]$Watch,
    [int]$Last = 10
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
        '  status [-Last 10]                        what is running now and the last runs',
        '  dashboard [-Open] [-Watch]               write .trio/dashboard.html (-Watch keeps it updating)',
        '  log    -Tool claude|agy-swarm|agy|codex -Job <job> -Note "<text>" [-Evidence <file>] [-State running|done|failed] [-Id <id>]   log a step Trio did not run',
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

function Get-JobSetting([string]$JobName) {
    $key = $JobName.ToLowerInvariant()
    $jobCfg = (Get-ModelConfig).Jobs[$key]
    $toolName = if ($jobCfg -and $jobCfg.tool) { ([string]$jobCfg.tool).Trim().ToLowerInvariant() } else { '' }
    if ($key -eq 'build' -and $toolName -eq 'agy') {
        $m = if ($Model) { $Model } elseif ($jobCfg -and $jobCfg.model) { [string]$jobCfg.model } else { '' }
        $e = if ($Effort) { $Effort } elseif ($jobCfg -and $jobCfg.effort) { [string]$jobCfg.effort } else { '' }
    } else {
        $m = if ($CodexModel) { $CodexModel } elseif ($jobCfg -and $jobCfg.model) { [string]$jobCfg.model } else { '' }
        $e = if ($CodexEffort) { $CodexEffort } elseif ($jobCfg -and $jobCfg.effort) { [string]$jobCfg.effort } else { '' }
    }
    return [PSCustomObject]@{
        Tool   = $toolName
        Model  = $m
        Effort = $e
    }
}

function Invoke-CodexRun([string]$CodexExe, [string[]]$CodexArgs, [string]$OutPath) {
    $logPath = "$OutPath.log"
    $existedBefore = Test-Path -LiteralPath $OutPath
    $beforeTime = if ($existedBefore) { (Get-Item -LiteralPath $OutPath).LastWriteTimeUtc } else { $null }
    # Per-subcommand defaults from model config; -CodexModel / -CodexEffort override them.
    $setting = Get-JobSetting $Command
    $useModel = $setting.Model
    $useEffort = $setting.Effort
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
    $skip = @('.trio/runs.jsonl', '.trio/dashboard.html', '.trio/dashboard.html.tmp')
    $filterList = {
        param([string[]]$Items)
        return @($Items | Where-Object {
            $norm = (($_.Trim() -replace '\\', '/') -replace '^\./', '').ToLowerInvariant()
            $norm -notin $skip
        })
    }
    $list = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    if ($list.Count -gt 0) { return (& $filterList $list) }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { return @() }
    $lines = @(& git status --porcelain -uall 2>$null)
    if ($LASTEXITCODE -ne 0) { return @() }
    $gitFiles = @($lines | Where-Object { $_ -and $_.Substring(0, 2) -notmatch 'D' } |
        ForEach-Object { $_.Substring(3).Trim('"') -replace '^.* -> ', '' })
    return (& $filterList $gitFiles)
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

function Invoke-Check([string[]]$FileList = $null) {
    # Free, script-only checks. Returns report lines; sets $script:CheckFailed.
    $script:CheckFailed = $false
    $report = [System.Collections.Generic.List[string]]::new()
    $fail = { param($msg) $report.Add("FAIL $msg"); $script:CheckFailed = $true }
    $sourceFiles = if ($null -ne $FileList) { $FileList } else { @(Get-CheckFiles) }
    $files = @($sourceFiles | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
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

$script:Run = $null
$script:RunClosed = $false
$script:RunStartedAt = $null

function Assert-SafeOutPath([string]$OutValue) {
    if ([string]::IsNullOrWhiteSpace($OutValue)) { return }
    $resolved = Resolve-FullPath $OutValue
    $trioDir = Resolve-FullPath '.trio'
    $blocked = @(
        (Join-Path $trioDir 'runs.jsonl'),
        (Join-Path $trioDir 'dashboard.html'),
        (Join-Path $trioDir 'dashboard.html.tmp')
    )
    foreach ($b in $blocked) {
        if ($resolved.Equals($b, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw '-Out cannot be .trio/runs.jsonl or .trio/dashboard.html.'
        }
    }
}

function Clear-ControlChars([string]$Text) {
    if ([string]::IsNullOrEmpty($Text)) { return '' }
    return ($Text -replace '\p{Cc}', ' ')
}

function Format-ShortText([string]$Text, [int]$MaxLen) {
    if ([string]::IsNullOrEmpty($Text)) { return '' }
    $clean = (Clear-ControlChars $Text).Trim()
    if ($clean.Length -le $MaxLen) { return $clean }
    if ($MaxLen -le 3) { return $clean.Substring(0, $MaxLen) }
    return ($clean.Substring(0, $MaxLen - 3) + '...')
}

function Get-RunLogPath {
    return (Join-Path (Resolve-FullPath '.trio') 'runs.jsonl')
}

function New-RunId {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $hex = '{0:x4}' -f (Get-Random -Minimum 0 -Maximum 65536)
    return "$stamp-$hex"
}

function ConvertTo-DateTimeOffset($Value) {
    if ($null -eq $Value) { return $null }
    if ($Value -is [datetimeoffset]) { return $Value }
    if ($Value -is [datetime]) { return [datetimeoffset]$Value }
    $s = [string]$Value
    if ([string]::IsNullOrWhiteSpace($s)) { return $null }
    $dto = [datetimeoffset]::MinValue
    if ([datetimeoffset]::TryParse($s, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind, [ref]$dto)) {
        return $dto
    }
    return $null
}

function ConvertTo-RunRecord($Raw) {
    if ($null -eq $Raw) { return $null }
    $getProp = {
        param([string]$PropName)
        if ($Raw -is [System.Collections.IDictionary]) {
            if ($Raw.Contains($PropName)) { return $Raw[$PropName] }
            return $null
        }
        $p = $Raw.PSObject.Properties[$PropName]
        if ($null -ne $p) { return $p.Value }
        return $null
    }
    $idVal = & $getProp 'id'
    if ([string]::IsNullOrWhiteSpace([string]$idVal)) { return $null }

    $startedRaw = & $getProp 'started'
    $startedDto = ConvertTo-DateTimeOffset $startedRaw
    $startedStr = if ($null -ne $startedDto) { $startedDto.ToString('o') } elseif ($null -ne $startedRaw) { [string]$startedRaw } else { '' }

    $endedRaw = & $getProp 'ended'
    $endedDto = ConvertTo-DateTimeOffset $endedRaw
    $endedStr = if ($null -ne $endedDto) { $endedDto.ToString('o') } elseif ($null -ne $endedRaw -and -not [string]::IsNullOrWhiteSpace([string]$endedRaw)) { [string]$endedRaw } else { $null }

    $durRaw = & $getProp 'durationSec'
    $durVal = if ($null -ne $durRaw -and '' -ne "$durRaw") { [double]$durRaw } else { $null }

    $exitRaw = & $getProp 'exitCode'
    $exitVal = if ($null -ne $exitRaw -and '' -ne "$exitRaw") { [int]$exitRaw } else { $null }

    $pidRaw = & $getProp 'pid'
    $pidVal = if ($null -ne $pidRaw -and '' -ne "$pidRaw") { [int]$pidRaw } else { $null }

    $deniedRaw = & $getProp 'denied_actions'
    $deniedVal = if ($null -ne $deniedRaw -and '' -ne "$deniedRaw") { [int]$deniedRaw } else { $null }

    $toStrOrEmpty = { param($v) if ($null -eq $v) { '' } else { [string]$v } }
    $toStrOrNull = { param($v) if ($null -eq $v -or [string]::IsNullOrEmpty([string]$v)) { $null } else { [string]$v } }

    return [ordered]@{
        id              = [string]$idVal
        status          = & $toStrOrEmpty (& $getProp 'status')
        tool            = & $toStrOrEmpty (& $getProp 'tool')
        job             = & $toStrOrEmpty (& $getProp 'job')
        model           = & $toStrOrEmpty (& $getProp 'model')
        effort          = & $toStrOrEmpty (& $getProp 'effort')
        subject         = & $toStrOrEmpty (& $getProp 'subject')
        cwd             = & $toStrOrEmpty (& $getProp 'cwd')
        started         = $startedStr
        ended           = $endedStr
        durationSec     = $durVal
        exitCode        = $exitVal
        outputFile      = & $toStrOrNull (& $getProp 'outputFile')
        pid             = $pidVal
        denied_actions  = $deniedVal
        conversation_id = & $toStrOrNull (& $getProp 'conversation_id')
        note            = & $toStrOrNull (& $getProp 'note')
        evidence        = & $toStrOrNull (& $getProp 'evidence')
    }
}

function Write-RunLine($Record) {
    try {
        $path = Prepare-OutFile '.trio/runs.jsonl'
        $json = $Record | ConvertTo-Json -Compress -Depth 5
        $bytes = [System.Text.UTF8Encoding]::new($false).GetBytes("$json`n")
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            $fs = $null
            try {
                $fs = [System.IO.File]::Open($path, [System.IO.FileMode]::Append, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
                $fs.Write($bytes, 0, $bytes.Length)
                return $true
            } catch [System.IO.IOException] {
                if ($attempt -eq 19) { throw }
                Start-Sleep -Milliseconds 50
            } finally {
                if ($null -ne $fs) { $fs.Dispose() }
            }
        }
        return $false
    } catch {
        $msg = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
        Write-Warning "Could not write the run log: $msg"
        return $false
    }
}

function Start-Run([string]$RunTool, [string]$RunJob, [string]$RunModel, [string]$RunEffort, [string]$Subject, [string]$OutputFile) {
    $now = Get-Date
    $script:RunStartedAt = $now
    $outVal = if ([string]::IsNullOrWhiteSpace($OutputFile)) { $null } else { $OutputFile }
    $script:Run = [ordered]@{
        id              = New-RunId
        status          = 'running'
        tool            = $RunTool
        job             = $RunJob
        model           = if ($null -eq $RunModel) { '' } else { $RunModel }
        effort          = if ($null -eq $RunEffort) { '' } else { $RunEffort }
        subject         = Format-ShortText $Subject 160
        cwd             = (Get-Location).ProviderPath
        started         = $now.ToString('o')
        ended           = $null
        durationSec     = $null
        exitCode        = $null
        outputFile      = $outVal
        pid             = $PID
        denied_actions  = $null
        conversation_id = $null
        note            = $null
        evidence        = $null
    }
    $script:RunClosed = $false
    $null = Write-RunLine $script:Run
}

function Complete-Run([string]$RunStatus, [int]$Code, [string]$RunNote) {
    if ($null -eq $script:Run -or $script:RunClosed) { return }
    $endTime = Get-Date
    $startTime = if ($null -ne $script:RunStartedAt) { $script:RunStartedAt } else {
        $dto = ConvertTo-DateTimeOffset $script:Run.started
        if ($null -ne $dto) { $dto.LocalDateTime } else { $endTime }
    }
    $dur = [math]::Round(($endTime - $startTime).TotalSeconds, 1)
    if ($dur -lt 0) { $dur = 0.0 }
    $script:Run.status = $RunStatus
    $script:Run.ended = $endTime.ToString('o')
    $script:Run.durationSec = $dur
    $script:Run.exitCode = $Code
    if (-not [string]::IsNullOrWhiteSpace($RunNote)) {
        $firstLine = ($RunNote -split '\r?\n')[0]
        $script:Run.note = Format-ShortText $firstLine 200
    }
    $null = Write-RunLine $script:Run
    $script:RunClosed = $true
}

function Exit-Job([int]$Code) {
    Complete-Run $(if ($Code -eq 0) { 'done' } else { 'failed' }) $Code ''
    exit $Code
}

function Resolve-LogTarget {
    $currentDir = [System.IO.Path]::GetFullPath((Get-Location).ProviderPath)
    $currentLog = Join-Path (Join-Path $currentDir '.trio') 'runs.jsonl'
    if (Test-Path -LiteralPath $currentLog -PathType Leaf) {
        return [PSCustomObject]@{
            Folder     = $currentDir
            LogPath    = $currentLog
            TrioDir    = Join-Path $currentDir '.trio'
            IsFallback = $false
            CurrentDir = $currentDir
        }
    }
    $repoDir = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
    $repoLog = Join-Path (Join-Path $repoDir '.trio') 'runs.jsonl'
    $isFallback = -not $currentDir.Equals($repoDir, [System.StringComparison]::OrdinalIgnoreCase)
    return [PSCustomObject]@{
        Folder     = $repoDir
        LogPath    = $repoLog
        TrioDir    = Join-Path $repoDir '.trio'
        IsFallback = $isFallback
        CurrentDir = $currentDir
    }
}

function Read-RawRunsById([string]$LogPath = '') {
    $byId = @{}
    $path = if ([string]::IsNullOrWhiteSpace($LogPath)) { Get-RunLogPath } else { $LogPath }
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return $byId }
    $fs = $null
    $sr = $null
    try {
        $fs = [System.IO.File]::Open($path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        $sr = [System.IO.StreamReader]::new($fs, [System.Text.UTF8Encoding]::new($false))
        while (-not $sr.EndOfStream) {
            $line = $sr.ReadLine()
            if ([string]::IsNullOrWhiteSpace($line)) { continue }
            try {
                $parsed = $line | ConvertFrom-Json -ErrorAction Stop
                $rec = ConvertTo-RunRecord $parsed
                if ($null -ne $rec) {
                    $byId[$rec.id] = $rec
                }
            } catch {
                # Skip unparsable lines silently.
            }
        }
    } finally {
        if ($null -ne $sr) { $sr.Dispose() }
        if ($null -ne $fs) { $fs.Dispose() }
    }
    return $byId
}

function Get-Runs([string]$LogPath = '') {
    $byId = Read-RawRunsById $LogPath
    if ($byId.Count -eq 0) { return @() }
    $sorted = @($byId.Values | Sort-Object -Descending -Property {
        $dto = ConvertTo-DateTimeOffset $_.started
        if ($null -ne $dto) { $dto.UtcTicks } else { [long]0 }
    })
    foreach ($run in $sorted) {
        if ($run.status -eq 'running' -and $null -ne $run.pid) {
            $proc = Get-Process -Id ([int]$run.pid) -ErrorAction SilentlyContinue
            $isInterrupted = $false
            if ($null -eq $proc) {
                $isInterrupted = $true
            } else {
                try {
                    $procStart = [datetimeoffset]$proc.StartTime
                    $runStart = ConvertTo-DateTimeOffset $run.started
                    if ($null -ne $runStart -and ($procStart - $runStart).TotalSeconds -gt 5) {
                        $isInterrupted = $true
                    }
                } catch {
                    # Keep running if process start time is inaccessible.
                }
            }
            if ($isInterrupted) {
                $run.status = 'interrupted'
                $run.note = 'Process ended without finishing (killed or crashed).'
            }
        }
    }
    return $sorted
}

function Format-Duration([double]$Seconds) {
    if ($Seconds -lt 0) { $Seconds = 0 }
    if ($Seconds -lt 10) {
        return [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, '{0:0.0}s', $Seconds)
    }
    $total = [int][math]::Round($Seconds)
    if ($total -lt 60) { return "${total}s" }
    if ($total -lt 3600) {
        $m = [int][math]::Floor($total / 60)
        $s = $total % 60
        return ('{0}m {1:00}s' -f $m, $s)
    }
    $h = [int][math]::Floor($total / 3600)
    $remM = [int][math]::Floor(($total % 3600) / 60)
    return ('{0}h {1:00}m' -f $h, $remM)
}

function Format-ReportPath([string]$FullPath, [string]$Cwd) {
    if ([string]::IsNullOrWhiteSpace($FullPath)) { return '-' }
    try {
        $normFull = [System.IO.Path]::GetFullPath($FullPath)
        $normCwd = [System.IO.Path]::GetFullPath($Cwd).TrimEnd('\', '/')
        $prefix = $normCwd + [System.IO.Path]::DirectorySeparatorChar
        if ($normFull.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
            return ($normFull.Substring($prefix.Length) -replace '\\', '/')
        }
        return $normFull
    } catch {
        return $FullPath
    }
}

function Format-PlainTable([string[]]$Headers, $Rows) {
    $widths = @{}
    foreach ($h in $Headers) {
        $max = $h.Length
        foreach ($r in $Rows) {
            $val = [string]$r[$h]
            if ($val.Length -gt $max) { $max = $val.Length }
        }
        $widths[$h] = $max
    }
    $lines = [System.Collections.Generic.List[string]]::new()
    $lines.Add((($Headers | ForEach-Object { $_.PadRight($widths[$_]) }) -join '  ').TrimEnd())
    $lines.Add((($Headers | ForEach-Object { ('-' * $widths[$_]) }) -join '  ').TrimEnd())
    foreach ($r in $Rows) {
        $lines.Add((($Headers | ForEach-Object { ([string]$r[$_]).PadRight($widths[$_]) }) -join '  ').TrimEnd())
    }
    return $lines
}

function Write-StatusReport([int]$Limit) {
    $target = Resolve-LogTarget
    if ($target.IsFallback) {
        Write-Output "Showing the log of $($target.Folder) (no log in $($target.CurrentDir))."
    } else {
        Write-Output "Showing the log of $($target.Folder)."
    }
    $runs = @(Get-Runs $target.LogPath)
    if ($runs.Count -eq 0) {
        Write-Output "No runs logged yet in $($target.LogPath)."
        return
    }
    $now = [datetimeoffset](Get-Date)
    $cwd = $target.Folder
    $outLines = [System.Collections.Generic.List[string]]::new()

    $running = @($runs | Where-Object { $_.status -eq 'running' })
    if ($running.Count -eq 0) {
        $outLines.Add('Nothing running.')
        $outLines.Add('')
    } else {
        $outLines.Add('Running now')
        $runRows = [System.Collections.Generic.List[hashtable]]::new()
        foreach ($r in $running) {
            $startDto = ConvertTo-DateTimeOffset $r.started
            $startedStr = if ($null -ne $startDto) { $startDto.LocalDateTime.ToString('HH:mm', [System.Globalization.CultureInfo]::InvariantCulture) } else { '-' }
            $elapsedStr = if ($null -ne $startDto) { Format-Duration ([math]::Max(0, ($now - $startDto).TotalSeconds)) } else { '-' }
            $runRows.Add(@{
                Started = $startedStr
                Tool    = Clear-ControlChars ([string]$r.tool)
                Job     = Clear-ControlChars ([string]$r.job)
                Elapsed = $elapsedStr
                Subject = Format-ShortText ([string]$r.subject) 40
            })
        }
        foreach ($l in (Format-PlainTable @('Started', 'Tool', 'Job', 'Elapsed', 'Subject') $runRows)) {
            $outLines.Add($l)
        }
        $outLines.Add('')
    }

    $countLimit = if ($Limit -lt 1) { 10 } else { $Limit }
    $recent = @($runs | Select-Object -First $countLimit)
    $outLines.Add("Last $countLimit runs")
    $histRows = [System.Collections.Generic.List[hashtable]]::new()
    foreach ($r in $recent) {
        $startDto = ConvertTo-DateTimeOffset $r.started
        $timeStr = if ($null -ne $startDto) { $startDto.LocalDateTime.ToString('MM-dd HH:mm', [System.Globalization.CultureInfo]::InvariantCulture) } else { '-' }
        if ($r.status -eq 'running' -and $null -ne $startDto) {
            $durStr = Format-Duration ([math]::Max(0, ($now - $startDto).TotalSeconds))
        } elseif ($null -ne $r.durationSec) {
            $durStr = Format-Duration ([double]$r.durationSec)
        } else {
            $durStr = '-'
        }
        $repPath = if ($r.outputFile) { [string]$r.outputFile } elseif ($r.evidence) { [string]$r.evidence } else { '' }
        $repShown = if ($repPath -and (Test-Path -LiteralPath $repPath -PathType Leaf)) { Format-ReportPath $repPath $cwd } else { '-' }
        $histRows.Add(@{
            Time     = $timeStr
            Tool     = Clear-ControlChars ([string]$r.tool)
            Job      = Clear-ControlChars ([string]$r.job)
            Duration = $durStr
            Result   = Clear-ControlChars ([string]$r.status)
            Report   = Clear-ControlChars $repShown
        })
    }
    foreach ($l in (Format-PlainTable @('Time', 'Tool', 'Job', 'Duration', 'Result', 'Report') $histRows)) {
        $outLines.Add($l)
    }
    Write-Output ($outLines -join [Environment]::NewLine)
}

function Write-Dashboard($Target = $null) {
    if ($null -eq $Target) { $Target = Resolve-LogTarget }
    $allRuns = @(Get-Runs $Target.LogPath)
    $now = Get-Date
    $nowOffset = [datetimeoffset]$now
    $todayDate = $now.Date

    $today = [ordered]@{
        'agy'       = [ordered]@{ runs = 0; seconds = 0.0; baseSeconds = 0.0 }
        'codex'     = [ordered]@{ runs = 0; seconds = 0.0; baseSeconds = 0.0 }
        'claude'    = [ordered]@{ runs = 0; seconds = 0.0; baseSeconds = 0.0 }
        'agy-swarm' = [ordered]@{ runs = 0; seconds = 0.0; baseSeconds = 0.0 }
        'script'    = [ordered]@{ runs = 0; seconds = 0.0; baseSeconds = 0.0 }
    }
    foreach ($r in $allRuns) {
        $startDto = ConvertTo-DateTimeOffset $r.started
        if ($null -eq $startDto -or $startDto.LocalDateTime.Date -ne $todayDate) { continue }
        $tKey = [string]$r.tool
        if (-not $today.Contains($tKey)) { continue }
        $today[$tKey].runs = [int]$today[$tKey].runs + 1
        if ($r.status -ne 'running' -and $null -ne $r.durationSec) {
            $today[$tKey].baseSeconds = [double]$today[$tKey].baseSeconds + [double]$r.durationSec
            $today[$tKey].seconds = [double]$today[$tKey].seconds + [double]$r.durationSec
        } elseif ($r.status -eq 'running') {
            $today[$tKey].seconds = [double]$today[$tKey].seconds + [math]::Max(0, ($nowOffset - $startDto).TotalSeconds)
        }
    }
    foreach ($k in @($today.Keys)) {
        $today[$k].seconds = [math]::Round([double]$today[$k].seconds, 1)
        $today[$k].baseSeconds = [math]::Round([double]$today[$k].baseSeconds, 1)
    }

    $topRuns = [object[]]@($allRuns | Select-Object -First 50 | ForEach-Object {
        $item = [ordered]@{}
        foreach ($key in $_.Keys) { $item[$key] = $_[$key] }
        $item['outputExists'] = [bool]($_.outputFile -and (Test-Path -LiteralPath ([string]$_.outputFile) -PathType Leaf))
        $item['evidenceExists'] = [bool]($_.evidence -and (Test-Path -LiteralPath ([string]$_.evidence) -PathType Leaf))
        $item
    })
    $payload = [ordered]@{
        generated = $now.ToString('o')
        cwd       = $Target.Folder
        today     = $today
        runs      = $topRuns
    }
    $json = ($payload | ConvertTo-Json -Compress -Depth 6).Replace('<', '\u003c')

    $template = @'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="5">
<title>Trio</title>
<style>
:root {
  color-scheme: light;
  --page: #FFFFFF; --surface: #FAFAFA; --surface-2: #F3F3F3; --selected: #EBEBEB;
  --line: #E4E4E4; --line-strong: #909090; --focus: #326E6E;
  --text: #161616; --text-2: #484848; --text-3: #6A6A6A;
  --action: #161616; --on-action: #FFFFFF;
  --control: #EEEEEE; --control-hover: #E1E1E1; --control-pressed: #D4D4D4;
  --lead: #326E6E; --lead-line: #86A2A2; --lead-ink: #326E6E; --lead-tint: #DEF6F5;
  --danger-ink: #C31B1F; --warning-ink: #946300; --success-ink: #007433;
}
@media (prefers-color-scheme: dark) {
  :root {
    color-scheme: dark;
    --page: #0A0A0A; --surface: #141414; --surface-2: #1E1E1E; --selected: #262626;
    --line: #2E2E2E; --line-strong: #626262; --focus: #629796;
    --text: #EBEBEB; --text-2: #B1B1B1; --text-3: #8D8D8D;
    --action: #F2F2F2; --on-action: #111111;
    --control: #292929; --control-hover: #353535; --control-pressed: #181818;
    --lead: #396D6D; --lead-line: #89A2A1; --lead-ink: #629796; --lead-tint: #172A2A;
    --danger-ink: #EC5D53; --warning-ink: #F0AC3F; --success-ink: #499F5F;
  }
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--page);
  color: var(--text);
  font-family: "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.5;
}
.page {
  max-width: 1120px;
  margin: 0 auto;
  padding: 32px;
}
.mono {
  font-family: ui-monospace, "Cascadia Mono", Consolas, monospace;
  font-size: 12px;
}
.num {
  font-variant-numeric: tabular-nums;
}
a {
  color: var(--text);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
}
a:hover {
  color: var(--lead-ink);
}
a:focus-visible, button:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.header-left {
  min-width: 0;
  flex: 1 1 240px;
}
.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}
.cwd {
  margin-top: 2px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.updated {
  color: var(--text-3);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.updated.stale {
  color: var(--warning-ink);
}
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 20px;
  min-width: 0;
}
.card.working {
  border-color: var(--lead-line);
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.card-name {
  font-size: 15px;
  font-weight: 600;
}
.card-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
  flex-shrink: 0;
}
.card-state.working {
  color: var(--lead-ink);
}
.state-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--line-strong);
  flex-shrink: 0;
}
.card-state.working .state-dot {
  background: var(--lead);
}
.card-line2 {
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-line2.idle {
  color: var(--text-2);
}
.card-line2.none {
  color: var(--text-3);
}
.card-line3 {
  margin-top: 2px;
  font-size: 13px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.card-today {
  margin-top: 12px;
  font-size: 13px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.section-bar {
  margin-top: 32px;
  margin-bottom: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.section-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  appearance: none;
  border: none;
  background: var(--control);
  color: var(--text);
  border-radius: 6px;
  padding: 4px 10px;
  min-height: 32px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.chip:hover {
  background: var(--control-hover);
}
.chip:active {
  background: var(--control-pressed);
}
.chip[aria-pressed="true"] {
  background: var(--action);
  color: var(--on-action);
}
.run-list {
  border-top: 1px solid var(--line);
}
.run-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 120px 76px 136px 230px;
  gap: 12px;
  align-items: start;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.col-time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.time-date {
  display: block;
  font-size: 12px;
  color: var(--text-3);
}
.col-what {
  min-width: 0;
}
.what-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.what-tool {
  font-weight: 600;
}
.what-sub {
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.what-note {
  color: var(--text-3);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.phone-meta {
  display: none;
}
.col-model {
  color: var(--text-3);
  font-size: 13px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-dur {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.col-result {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  white-space: nowrap;
}
.res-done { color: var(--success-ink); }
.res-failed { color: var(--danger-ink); }
.res-interrupted { color: var(--warning-ink); }
.res-running { color: var(--lead-ink); }
.res-icon {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}
.res-denied {
  color: var(--danger-ink);
  font-variant-numeric: tabular-nums;
}
.col-report {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-report.empty {
  color: var(--text-3);
}
.report-missing {
  color: var(--text-3);
}
.empty-msg {
  margin: 0;
  color: var(--text-2);
}
.empty-filter {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  color: var(--text-2);
}
@media (max-width: 899px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 639px) {
  .page {
    padding: 16px;
  }
  .chip {
    min-height: 44px;
    padding: 6px 12px;
  }
  .run-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
  }
  .col-time, .col-model, .col-dur, .col-report {
    display: none;
  }
  .col-what {
    display: contents;
  }
  .what-title {
    grid-column: 1;
    grid-row: 1;
  }
  .col-result {
    grid-column: 2;
    grid-row: 1;
    justify-self: end;
  }
  .what-sub, .what-note {
    grid-column: 1 / -1;
  }
  .phone-meta {
    display: block;
    grid-column: 1 / -1;
    color: var(--text-3);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
}
@media (max-width: 559px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .card {
    padding: 14px;
  }
  .card-top {
    flex-wrap: wrap;
    row-gap: 2px;
  }
  .card-name {
    font-size: 14px;
  }
}
</style>
</head>
<body>
<main class="page">
  <header class="header">
    <div class="header-left">
      <h1 class="title">Trio</h1>
      <div class="cwd mono" id="cwd"></div>
    </div>
    <div class="updated" id="updated"></div>
  </header>
  <section class="cards" id="cards" aria-label="Tools"></section>
  <div class="section-bar">
    <h2 class="section-title">Recent runs</h2>
    <div class="chips" id="chips" role="group" aria-label="Filter by tool"></div>
  </div>
  <section id="runs-container"></section>
</main>
<script type="application/json" id="trio-data">__TRIO_DATA__</script>
<script>
(function () {
  var TOOL_CARDS = ['agy', 'codex', 'claude', 'agy-swarm'];
  var FILTER_TOOLS = ['agy', 'codex', 'claude', 'agy-swarm', 'script'];
  var TOOL_NAMES = {
    'agy': 'agy',
    'codex': 'Codex',
    'claude': 'Claude',
    'agy-swarm': 'Swarm',
    'script': 'Script'
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var rawEl = document.getElementById('trio-data');
  var data = { generated: '', cwd: '', today: {}, runs: [] };
  try {
    data = JSON.parse(rawEl ? rawEl.textContent : '{}');
  } catch (e) {
    data = { generated: '', cwd: '', today: {}, runs: [] };
  }
  if (!Array.isArray(data.runs)) {
    data.runs = [];
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatTime(d) {
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function formatTimeSec(d) {
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function formatShortDate(d) {
    return MONTHS[d.getMonth()] + ' ' + d.getDate();
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  function formatDuration(sec) {
    if (typeof sec !== 'number' || !isFinite(sec)) { return '-'; }
    if (sec < 0) { sec = 0; }
    if (sec < 10) { return sec.toFixed(1) + 's'; }
    var total = Math.round(sec);
    if (total < 60) { return total + 's'; }
    if (total < 3600) {
      var m = Math.floor(total / 60);
      var s = total % 60;
      return m + 'm ' + pad2(s) + 's';
    }
    var h = Math.floor(total / 3600);
    var rm = Math.floor((total % 3600) / 60);
    return h + 'h ' + pad2(rm) + 'm';
  }

  function formatTodayDuration(sec) {
    if (typeof sec !== 'number' || !isFinite(sec) || sec < 0) { sec = 0; }
    if (sec < 60) { return Math.round(sec) + 's'; }
    return Math.round(sec / 60) + ' min';
  }

  function formatRelative(d, now) {
    var diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 60) { return 'just now'; }
    var mins = Math.floor(diffSec / 60);
    if (mins < 60) { return mins + ' min ago'; }
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) { return hrs + ' h ago'; }
    return 'on ' + formatShortDate(d);
  }

  function toolLabel(key) {
    return TOOL_NAMES[key] || key || '';
  }

  function fileNameOnly(fullPath) {
    var normalized = String(fullPath || '').replace(/\\/g, '/');
    var idx = normalized.lastIndexOf('/');
    return idx >= 0 ? normalized.slice(idx + 1) : normalized;
  }

  function makeReportLink(fullPath) {
    var a = document.createElement('a');
    var normalized = String(fullPath).replace(/\\/g, '/');
    var encoded = normalized.split('/').map(function (seg, idx) {
      if (idx === 0 && /^[A-Za-z]:$/.test(seg)) { return seg; }
      return encodeURIComponent(seg);
    }).join('/');
    var prefix = encoded.charAt(0) === '/' ? 'file://' : 'file:///';
    a.setAttribute('href', prefix + encoded);
    a.title = fullPath;
    a.className = 'mono';
    a.textContent = fileNameOnly(fullPath);
    return a;
  }

  function makeResultIcon(status) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('width', '12');
    svg.setAttribute('height', '12');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'res-icon');

    if (status === 'done') {
      var p1 = document.createElementNS(ns, 'path');
      p1.setAttribute('d', 'M2 6.5 L4.8 9.2 L10 3.2');
      p1.setAttribute('fill', 'none');
      p1.setAttribute('stroke', 'currentColor');
      p1.setAttribute('stroke-width', '2');
      p1.setAttribute('stroke-linecap', 'round');
      p1.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p1);
    } else if (status === 'failed') {
      var p2 = document.createElementNS(ns, 'path');
      p2.setAttribute('d', 'M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5');
      p2.setAttribute('fill', 'none');
      p2.setAttribute('stroke', 'currentColor');
      p2.setAttribute('stroke-width', '2');
      p2.setAttribute('stroke-linecap', 'round');
      svg.appendChild(p2);
    } else if (status === 'interrupted') {
      var p3 = document.createElementNS(ns, 'path');
      p3.setAttribute('d', 'M6 2 V6.8');
      p3.setAttribute('fill', 'none');
      p3.setAttribute('stroke', 'currentColor');
      p3.setAttribute('stroke-width', '2');
      p3.setAttribute('stroke-linecap', 'round');
      svg.appendChild(p3);
      var c1 = document.createElementNS(ns, 'circle');
      c1.setAttribute('cx', '6');
      c1.setAttribute('cy', '9.6');
      c1.setAttribute('r', '1.1');
      c1.setAttribute('fill', 'currentColor');
      svg.appendChild(c1);
    } else {
      var c2 = document.createElementNS(ns, 'circle');
      c2.setAttribute('cx', '6');
      c2.setAttribute('cy', '6');
      c2.setAttribute('r', '3.5');
      c2.setAttribute('fill', 'currentColor');
      svg.appendChild(c2);
    }
    return svg;
  }

  function renderHeader() {
    var cwdEl = document.getElementById('cwd');
    cwdEl.textContent = data.cwd || '';
    cwdEl.title = data.cwd || '';

    var updEl = document.getElementById('updated');
    var genDate = data.generated ? new Date(data.generated) : null;
    if (genDate && !isNaN(genDate.getTime())) {
      var tStr = formatTimeSec(genDate);
      var ageMs = Date.now() - genDate.getTime();
      if (ageMs > 15000) {
        updEl.className = 'updated stale';
        updEl.textContent = 'Not updating since ' + tStr + '. Run: pwsh scripts/trio.ps1 dashboard -Watch';
      } else {
        updEl.className = 'updated';
        updEl.textContent = 'Updated ' + tStr;
      }
    } else {
      updEl.textContent = '';
    }
  }

  function renderCards() {
    var container = document.getElementById('cards');
    container.textContent = '';
    var now = new Date();
    var hasAnyRuns = data.runs.length > 0;

    TOOL_CARDS.forEach(function (toolKey) {
      var toolRuns = data.runs.filter(function (r) { return r.tool === toolKey; });
      var activeRuns = toolRuns.filter(function (r) { return r.status === 'running'; });
      var isWorking = activeRuns.length > 0;

      var card = document.createElement('article');
      card.className = isWorking ? 'card working' : 'card';

      var top = document.createElement('div');
      top.className = 'card-top';

      var nameEl = document.createElement('div');
      nameEl.className = 'card-name';
      nameEl.textContent = toolLabel(toolKey);

      var stateEl = document.createElement('div');
      stateEl.className = isWorking ? 'card-state working' : 'card-state';
      var dot = document.createElement('span');
      dot.className = 'state-dot';
      dot.setAttribute('aria-hidden', 'true');
      var stateWord = document.createElement('span');
      stateWord.textContent = isWorking ? 'Working' : 'Idle';
      stateEl.appendChild(dot);
      stateEl.appendChild(stateWord);

      top.appendChild(nameEl);
      top.appendChild(stateEl);
      card.appendChild(top);

      if (isWorking) {
        var cur = activeRuns[0];
        var l2 = document.createElement('div');
        l2.className = 'card-line2';
        var subText = cur.subject || '';
        l2.textContent = subText ? (cur.job + ' \u00b7 ' + subText) : (cur.job || '');
        if (subText) { l2.title = subText; }
        card.appendChild(l2);

        var l3 = document.createElement('div');
        l3.className = 'card-line3';
        l3.appendChild(document.createTextNode('Running for '));
        var durSpan = document.createElement('span');
        var startDate = cur.started ? new Date(cur.started) : null;
        if (startDate && !isNaN(startDate.getTime())) {
          durSpan.setAttribute('data-live-started', cur.started);
          durSpan.textContent = formatDuration((now.getTime() - startDate.getTime()) / 1000);
        } else {
          durSpan.textContent = '-';
        }
        l3.appendChild(durSpan);
        if (activeRuns.length > 1) {
          l3.appendChild(document.createTextNode(' \u00b7 ' + activeRuns.length + ' running'));
        }
        card.appendChild(l3);
      } else {
        var lastRun = toolRuns.length > 0 ? toolRuns[0] : null;
        var l2Idle = document.createElement('div');
        if (lastRun) {
          l2Idle.className = 'card-line2 idle';
          var refIso = lastRun.ended || lastRun.started;
          var refDate = refIso ? new Date(refIso) : null;
          var rel = (refDate && !isNaN(refDate.getTime())) ? formatRelative(refDate, now) : '';
          l2Idle.textContent = 'Last: ' + (lastRun.job || '') + (rel ? ', ' + rel : '');
        } else {
          l2Idle.className = 'card-line2 none';
          l2Idle.textContent = 'No runs yet';
        }
        card.appendChild(l2Idle);
      }

      if (hasAnyRuns) {
        var todayEl = document.createElement('div');
        todayEl.className = 'card-today';
        var tStat = (data.today && data.today[toolKey]) ? data.today[toolKey] : { runs: 0, seconds: 0, baseSeconds: 0 };
        var tCount = Number(tStat.runs) || 0;
        if (tCount > 0) {
          var runWord = tCount === 1 ? 'run' : 'runs';
          todayEl.appendChild(document.createTextNode('Today: ' + tCount + ' ' + runWord + ' \u00b7 '));
          var tDurSpan = document.createElement('span');
          tDurSpan.setAttribute('data-today-tool', toolKey);
          tDurSpan.textContent = formatTodayDuration(computeTodaySeconds(toolKey, now));
          todayEl.appendChild(tDurSpan);
        } else {
          todayEl.textContent = 'Today: no runs';
        }
        card.appendChild(todayEl);
      }

      container.appendChild(card);
    });
  }

  function getActiveFilter() {
    var h = (location.hash || '').replace(/^#/, '').trim().toLowerCase();
    if (FILTER_TOOLS.indexOf(h) >= 0) { return h; }
    return '';
  }

  function setActiveFilter(toolKey) {
    if (toolKey) {
      location.hash = '#' + toolKey;
    } else if (location.hash) {
      location.hash = '';
    }
    renderRecent();
  }

  function renderRecent() {
    var chipsEl = document.getElementById('chips');
    var listHost = document.getElementById('runs-container');
    chipsEl.textContent = '';
    listHost.textContent = '';

    if (data.runs.length === 0) {
      var emptyP = document.createElement('p');
      emptyP.className = 'empty-msg';
      emptyP.textContent = 'No runs logged yet. Runs appear here when you use scripts/trio.ps1.';
      listHost.appendChild(emptyP);
      return;
    }

    var active = getActiveFilter();
    var counts = {};
    FILTER_TOOLS.forEach(function (t) { counts[t] = 0; });
    data.runs.forEach(function (r) {
      if (counts.hasOwnProperty(r.tool)) { counts[r.tool]++; }
    });

    function addChip(key, label) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('aria-pressed', active === key ? 'true' : 'false');
      btn.textContent = label;
      btn.addEventListener('click', function () {
        setActiveFilter(key);
      });
      chipsEl.appendChild(btn);
    }

    addChip('', 'All ' + data.runs.length);
    FILTER_TOOLS.forEach(function (t) {
      if (counts[t] > 0) {
        addChip(t, toolLabel(t) + ' ' + counts[t]);
      }
    });

    var filtered = active ? data.runs.filter(function (r) { return r.tool === active; }) : data.runs;
    if (filtered.length === 0) {
      var wrap = document.createElement('div');
      wrap.className = 'empty-filter';
      var msg = document.createElement('span');
      msg.textContent = 'No ' + toolLabel(active) + ' runs in the last 50.';
      var showAll = document.createElement('button');
      showAll.type = 'button';
      showAll.className = 'chip';
      showAll.textContent = 'Show all';
      showAll.addEventListener('click', function () {
        setActiveFilter('');
      });
      wrap.appendChild(msg);
      wrap.appendChild(showAll);
      listHost.appendChild(wrap);
      return;
    }

    var now = new Date();
    var list = document.createElement('div');
    list.className = 'run-list';

    filtered.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'run-row';

      var startDate = r.started ? new Date(r.started) : null;
      var validStart = startDate && !isNaN(startDate.getTime());
      var sameDay = validStart ? isSameDay(startDate, now) : true;
      var timeText = validStart ? formatTime(startDate) : '-';

      var colTime = document.createElement('div');
      colTime.className = 'col-time';
      colTime.textContent = timeText;
      if (validStart && !sameDay) {
        var dateSpan = document.createElement('span');
        dateSpan.className = 'time-date';
        dateSpan.textContent = formatShortDate(startDate);
        colTime.appendChild(dateSpan);
      }
      row.appendChild(colTime);

      var colWhat = document.createElement('div');
      colWhat.className = 'col-what';

      var titleDiv = document.createElement('div');
      titleDiv.className = 'what-title';
      var toolSpan = document.createElement('span');
      toolSpan.className = 'what-tool';
      toolSpan.textContent = toolLabel(r.tool);
      titleDiv.appendChild(toolSpan);
      if (r.job) {
        titleDiv.appendChild(document.createTextNode(' ' + r.job));
      }
      colWhat.appendChild(titleDiv);

      if (r.subject) {
        var subDiv = document.createElement('div');
        subDiv.className = 'what-sub';
        subDiv.textContent = r.subject;
        subDiv.title = r.subject;
        colWhat.appendChild(subDiv);
      }

      if (r.note && r.note !== r.subject) {
        var noteDiv = document.createElement('div');
        noteDiv.className = 'what-note';
        noteDiv.textContent = r.note;
        colWhat.appendChild(noteDiv);
      }

      var durText = '-';
      var hasDur = false;
      var isLive = r.status === 'running' && validStart;
      if (isLive) {
        durText = formatDuration((now.getTime() - startDate.getTime()) / 1000);
        hasDur = true;
      } else if (typeof r.durationSec === 'number') {
        durText = formatDuration(r.durationSec);
        hasDur = true;
      }

      var reportPath = '';
      var reportExists = false;
      if (r.outputFile) {
        reportPath = r.outputFile;
        reportExists = Boolean(r.outputExists);
      } else if (r.evidence) {
        reportPath = r.evidence;
        reportExists = Boolean(r.evidenceExists);
      }

      function makeReportNode(fullPath, exists) {
        if (exists) { return makeReportLink(fullPath); }
        var span = document.createElement('span');
        span.className = 'mono report-missing';
        span.title = 'Not written: ' + fullPath;
        span.textContent = fileNameOnly(fullPath);
        return span;
      }

      var phoneMeta = document.createElement('div');
      phoneMeta.className = 'phone-meta';
      var phoneTime = (validStart && !sameDay) ? (formatShortDate(startDate) + ' ' + timeText) : timeText;
      phoneMeta.appendChild(document.createTextNode(phoneTime));
      if (hasDur) {
        phoneMeta.appendChild(document.createTextNode(' \u00b7 '));
        var phoneDur = document.createElement('span');
        if (isLive) { phoneDur.setAttribute('data-live-started', r.started); }
        phoneDur.textContent = durText;
        phoneMeta.appendChild(phoneDur);
      }
      if (reportPath) {
        phoneMeta.appendChild(document.createTextNode(' \u00b7 '));
        phoneMeta.appendChild(makeReportNode(reportPath, reportExists));
      }
      colWhat.appendChild(phoneMeta);
      row.appendChild(colWhat);

      var colModel = document.createElement('div');
      colModel.className = 'col-model';
      var modelParts = [];
      if (r.model) { modelParts.push(r.model); }
      if (r.effort) { modelParts.push(r.effort); }
      var modelText = modelParts.length > 0 ? modelParts.join(' \u00b7 ') : '-';
      colModel.textContent = modelText;
      if (modelParts.length > 0) { colModel.title = modelText; }
      row.appendChild(colModel);

      var colDur = document.createElement('div');
      colDur.className = 'col-dur';
      if (isLive) { colDur.setAttribute('data-live-started', r.started); }
      colDur.textContent = durText;
      row.appendChild(colDur);

      var colRes = document.createElement('div');
      var st = r.status || 'done';
      var resClass = st === 'done' ? 'res-done' :
        st === 'failed' ? 'res-failed' :
        st === 'interrupted' ? 'res-interrupted' : 'res-running';
      var resWord = st === 'done' ? 'Done' :
        st === 'failed' ? 'Failed' :
        st === 'interrupted' ? 'Interrupted' : 'Running';
      colRes.className = 'col-result ' + resClass;
      colRes.appendChild(makeResultIcon(st));
      var wordSpan = document.createElement('span');
      wordSpan.textContent = resWord;
      colRes.appendChild(wordSpan);
      if (r.tool === 'agy' && r.job === 'build' && typeof r.denied_actions === 'number' && r.denied_actions > 0) {
        var denSpan = document.createElement('span');
        denSpan.className = 'res-denied';
        denSpan.textContent = '\u00b7 ' + r.denied_actions + ' denied';
        colRes.appendChild(denSpan);
      }
      row.appendChild(colRes);

      var colRep = document.createElement('div');
      if (reportPath) {
        colRep.className = 'col-report';
        colRep.appendChild(makeReportNode(reportPath, reportExists));
      } else {
        colRep.className = 'col-report empty';
        colRep.textContent = '-';
      }
      row.appendChild(colRep);

      list.appendChild(row);
    });

    listHost.appendChild(list);
  }

  function computeTodaySeconds(toolKey, now) {
    var tStat = (data.today && data.today[toolKey]) ? data.today[toolKey] : null;
    var base = tStat && typeof tStat.baseSeconds === 'number' ? tStat.baseSeconds : (tStat ? (Number(tStat.seconds) || 0) : 0);
    var total = base;
    for (var i = 0; i < data.runs.length; i++) {
      var r = data.runs[i];
      if (r.tool !== toolKey || r.status !== 'running' || !r.started) { continue; }
      var sd = new Date(r.started);
      if (!isNaN(sd.getTime()) && isSameDay(sd, now)) {
        var elapsed = (now.getTime() - sd.getTime()) / 1000;
        if (elapsed > 0) { total += elapsed; }
      }
    }
    return total;
  }

  function tickLive() {
    var now = new Date();
    var nowMs = now.getTime();
    var nodes = document.querySelectorAll('[data-live-started]');
    for (var i = 0; i < nodes.length; i++) {
      var iso = nodes[i].getAttribute('data-live-started');
      var d = new Date(iso);
      if (!isNaN(d.getTime())) {
        nodes[i].textContent = formatDuration((nowMs - d.getTime()) / 1000);
      }
    }
    var todayNodes = document.querySelectorAll('[data-today-tool]');
    for (var j = 0; j < todayNodes.length; j++) {
      var tk = todayNodes[j].getAttribute('data-today-tool');
      todayNodes[j].textContent = formatTodayDuration(computeTodaySeconds(tk, now));
    }
  }

  renderHeader();
  renderCards();
  renderRecent();
  window.addEventListener('hashchange', renderRecent);
  window.setInterval(tickLive, 1000);
})();
</script>
</body>
</html>
'@

    $html = $template.Replace('__TRIO_DATA__', $json)
    Ensure-Dir $Target.TrioDir
    $dashPath = Join-Path $Target.TrioDir 'dashboard.html'
    $tmpPath = "$dashPath.tmp"
    [System.IO.File]::WriteAllText($tmpPath, $html, [System.Text.UTF8Encoding]::new($false))
    $replaced = $false
    $lastErr = ''
    for ($attempt = 0; $attempt -lt 10; $attempt++) {
        try {
            Move-Item -LiteralPath $tmpPath -Destination $dashPath -Force -ErrorAction Stop
            $replaced = $true
            break
        } catch {
            $lastErr = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
            if (Test-Path -LiteralPath $dashPath -PathType Leaf) {
                try {
                    [System.IO.File]::Replace($tmpPath, $dashPath, $null)
                    $replaced = $true
                    break
                } catch {
                    $lastErr = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
                }
            }
            if ($attempt -lt 9) {
                Start-Sleep -Milliseconds 100
            }
        }
    }
    if (-not $replaced) {
        Write-Warning "Could not update the dashboard this time: $lastErr"
    }
    return $dashPath
}

try {
    switch ($Command.ToLowerInvariant()) {
        { $_ -in @('help', '-h', '--help', '') } {
            Show-Usage
            exit 0
        }
        'build' {
            Assert-SafeOutPath $Out
            Test-ModelAge
            if (-not $Brief) { throw 'build requires -Brief <file>.' }
            $buildJob = (Get-ModelConfig).Jobs['build']
            $buildTool = if ($buildJob -and $buildJob.tool) { ([string]$buildJob.tool).Trim().ToLowerInvariant() } else { '' }
            if ($buildTool -notin @('agy', 'codex')) {
                throw "Job 'build' tool must be agy or codex."
            }
            if ($buildTool -eq 'codex') {
                if ($PSBoundParameters.ContainsKey('Conversation') -or $PSBoundParameters.ContainsKey('Model') -or $PSBoundParameters.ContainsKey('Effort')) {
                    throw 'With Codex as builder use -CodexModel / -CodexEffort; -Conversation is agy only.'
                }
                $outRel = if ($Out) { $Out } else { ".trio/build-$(Get-Date -Format 'yyyyMMdd-HHmmss').md" }
                $outPath = Resolve-FullPath $outRel
                $setting = Get-JobSetting 'build'
                Start-Run 'codex' 'build' $setting.Model $setting.Effort $Brief $outPath
                if (-not (Test-Path -LiteralPath $Brief)) { throw "Brief file not found: $Brief" }
                $codex = Find-Codex
                # Start with a word, so a brief opening with '-' or '---' is not read as a Codex option.
                $briefText = "Brief:`n" + (Get-Content -LiteralPath $Brief -Raw -ErrorAction Stop).TrimEnd() + "`n`n$CodexBuildFooter"
                $outPath = Prepare-OutFile $outRel
                $cwd = (Get-Location).ProviderPath
                Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '-C', $cwd, '-o', $outPath, $briefText) $outPath
            } else {
                $outRel = if ($Out) { $Out } else { ".trio/build-$(Get-Date -Format 'yyyyMMdd-HHmmss').json" }
                $outPath = Resolve-FullPath $outRel
                $setting = Get-JobSetting 'build'
                $useModel = $setting.Model
                $useEffort = $setting.Effort
                Start-Run 'agy' 'build' $useModel $useEffort $Brief $outPath
                if (-not (Test-Path -LiteralPath $Brief)) { throw "Brief file not found: $Brief" }
                $agy = Find-Agy
                $briefText = (Get-Content -LiteralPath $Brief -Raw -ErrorAction Stop).TrimEnd() + "`n`n$AgyFooter"
                $outPath = Prepare-OutFile $outRel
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
                    $script:Run.note = Format-ShortText "Could not parse agy JSON output ($outPath)." 200
                    Exit-Job 1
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
                $script:Run.conversation_id = $convId
                $script:Run.denied_actions = $denied.Count
                if ($status -ne 'SUCCESS' -or $denied.Count -gt 0 -or $code -ne 0) {
                    $deniedList = if ($denied.Count -gt 0) { $denied -join ', ' } else { 'none' }
                    $shownStatus = if ($status) { $status } else { 'missing' }
                    $hint = if ($denied.Count -gt 0) { " Headless agy auto-denies shell commands; the brief should say 'use file tools only'." } else { " See agy's error output above." }
                    Write-Warning "agy finished with status='$shownStatus' (exit $code), denied_actions=[$deniedList].$hint Raw JSON: $outPath"
                    if ($finalText) { Write-Output $finalText }
                    $script:Run.note = Format-ShortText "agy finished with status='$shownStatus' (exit $code), denied_actions=[$deniedList]." 200
                    Exit-Job 1
                }
                if ($finalText) { Write-Output $finalText }
            }
        }
        'review' {
            Assert-SafeOutPath $Out
            Test-ModelAge
            $fileList = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
            $hasFiles = $fileList.Count -gt 0
            $hasCriteria = -not [string]::IsNullOrWhiteSpace($Criteria)
            $hasGitChanges = Test-GitChanges
            $outRel = if ($Out) { $Out } else { '.trio/codex-review.md' }
            $outPath = Resolve-FullPath $outRel
            $subject = if ($hasFiles) { $fileList -join ', ' } elseif ($hasCriteria) { $Criteria.Trim() } else { 'uncommitted changes' }
            $setting = Get-JobSetting 'review'
            Start-Run 'codex' 'review' $setting.Model $setting.Effort $subject $outPath
            $codex = Find-Codex
            $outPath = Prepare-OutFile $outRel
            if (-not $hasFiles -and -not $hasCriteria -and $hasGitChanges) {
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
            Assert-SafeOutPath $Out
            Test-ModelAge
            if (-not $Bug) { throw 'fix requires -Bug "<text>".' }
            $outRel = if ($Out) { $Out } else { '.trio/codex-fix.md' }
            $outPath = Resolve-FullPath $outRel
            $setting = Get-JobSetting 'fix'
            Start-Run 'codex' 'fix' $setting.Model $setting.Effort $Bug $outPath
            $codex = Find-Codex
            $outPath = Prepare-OutFile $outRel
            $cwd = (Get-Location).ProviderPath
            $reproPart = if ($Repro) { " Repro: $Repro." } else { '' }
            $triedPart = if ($Tried) { " What was already tried: $Tried." } else { '' }
            $fixPrompt = "Bug: $Bug.$reproPart$triedPart Find the root cause and fix it with the smallest change. $SafetyRule Reply with root cause, files changed, and how you verified."
            Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '-C', $cwd, '-o', $outPath, $fixPrompt) $outPath
        }
        'image' {
            Assert-SafeOutPath $Out
            Test-ModelAge
            if (-not $Prompt) { throw 'image requires -Prompt "<text>".' }
            if (-not $Name) { throw 'image requires -Name <file.png>.' }
            $outRel = if ($Out) { $Out } else { '.trio/codex-img.md' }
            $outPath = Resolve-FullPath $outRel
            $setting = Get-JobSetting 'image'
            Start-Run 'codex' 'image' $setting.Model $setting.Effort $Name $outPath
            $codex = Find-Codex
            $outDirPath = Resolve-FullPath $OutDir
            Ensure-Dir $outDirPath
            $outPath = Prepare-OutFile $outRel
            $imgPrompt = "Generate one image: $Prompt. $SafetyRule Save it in the current folder as $Name. Reply with the file path and pixel size."
            Invoke-CodexRun $codex @('exec', '-s', 'workspace-write', '--skip-git-repo-check', '--ephemeral', '-C', $outDirPath, '-o', $outPath, $imgPrompt) $outPath
        }
        'check' {
            Assert-SafeOutPath $Out
            Test-ModelAge
            $checkFiles = @(Get-CheckFiles)
            $fileList = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
            $subject = if ($fileList.Count -gt 0) { $fileList -join ', ' } else { 'changed files' }
            $outPath = if ($Out) { Resolve-FullPath $Out } else { $null }
            Start-Run 'script' 'check' '' '' $subject $outPath
            $report = Invoke-Check $checkFiles
            $text = $report -join [Environment]::NewLine
            if ($Out) { Set-Content -LiteralPath (Prepare-OutFile $Out) -Value $text -Encoding utf8 }
            Write-Output $text
            if ($script:CheckFailed) { Exit-Job 1 }
        }
        'test' {
            Assert-SafeOutPath $Out
            Test-ModelAge
            $checkFiles = @(Get-CheckFiles)
            $fileList = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
            $subject = if ($fileList.Count -gt 0) { $fileList -join ', ' } else { 'changed files' }
            $outRel = if ($Out) { $Out } else { '.trio/codex-test.md' }
            $outPath = Resolve-FullPath $outRel
            $setting = Get-JobSetting 'test'
            Start-Run 'codex' 'test' $setting.Model $setting.Effort $subject $outPath
            # The free script check runs here, not inside Codex: Codex's sandbox cannot start pwsh.
            # If it fails, stop before spending any GPT tokens.
            $report = Invoke-Check $checkFiles
            $reportText = $report -join [Environment]::NewLine
            if ($script:CheckFailed) {
                Write-Output $reportText
                Write-Output 'Script check failed, so Codex was not run. Fix these first.'
                $script:Run.note = 'Script check failed, so Codex was not run.'
                Exit-Job 1
            }
            $codex = Find-Codex
            $outPath = Prepare-OutFile $outRel
            $cwd = (Get-Location).ProviderPath
            $checked = $checkFiles -join ', '
            # Headless Codex has no browser tool and cannot start pwsh, but it can run node.
            $urlPart = if ($Url) {
                " Use node (node -e with fetch, writing nothing to disk) to confirm that $Url and every module, stylesheet, font, image and JSON file the changed files import or reference return HTTP 200."
            } else { '' }
            $testPrompt = "A script check of the changed files ($checked) already passed: JSON valid, JS syntax valid, no TODO markers, all text and links taken from the brief.$urlPart Then read the changed files and look for errors a browser would hit at runtime: wrong import or asset paths, undefined names, missing DOM elements, handlers that are never attached. Do not edit, create or delete any files. Reply in at most 15 lines: first line PASS or FAIL, then the findings, most severe first, each with file:line."
            Invoke-CodexRun $codex @('exec', '-s', 'read-only', '--skip-git-repo-check', '--ephemeral', '-C', $cwd, '-o', $outPath, $testPrompt) $outPath
        }
        'status' {
            Write-StatusReport $Last
        }
        'dashboard' {
            $target = Resolve-LogTarget
            if ($target.IsFallback) {
                Write-Output "Showing the log of $($target.Folder) (no log in $($target.CurrentDir))."
            } else {
                Write-Output "Showing the log of $($target.Folder)."
            }
            $dashPath = Write-Dashboard $target
            $fileUrl = [System.Uri]::new($dashPath).AbsoluteUri
            Write-Output "Dashboard: $dashPath"
            Write-Output "Open in a browser: $fileUrl"
            if ($Open) {
                Start-Process -FilePath $dashPath
            }
            if ($Watch) {
                Write-Output 'Updating every 5 seconds. Stop with Ctrl+C.'
                while ($true) {
                    Start-Sleep -Seconds 5
                    try {
                        $null = Write-Dashboard $target
                    } catch {
                        $msg = ($_.Exception.Message -replace '[\r\n]+', ' ').Trim()
                        Write-Warning "Could not update the dashboard this time: $msg"
                    }
                }
            }
        }
        'log' {
            $hasState = -not [string]::IsNullOrWhiteSpace($State)
            $effectiveState = if ($hasState) { $State.ToLowerInvariant() } else { 'done' }
            if (-not [string]::IsNullOrWhiteSpace($Id)) {
                $targetId = $Id.Trim()
                $byId = Read-RawRunsById
                if (-not $byId.ContainsKey($targetId)) {
                    throw "No run with id $targetId in .trio/runs.jsonl."
                }
                $existing = $byId[$targetId]
                $now = Get-Date
                $startDto = ConvertTo-DateTimeOffset $existing.started
                $wasRunning = ($existing.status -eq 'running')
                if ($wasRunning) {
                    $newStatus = $effectiveState
                    $endedVal = if ($newStatus -eq 'running') { $null } else { $now.ToString('o') }
                    $durVal = if ($newStatus -eq 'running') {
                        $null
                    } elseif ($null -ne $startDto) {
                        [math]::Round([math]::Max(0, ([datetimeoffset]$now - $startDto).TotalSeconds), 1)
                    } else {
                        0.0
                    }
                    $exitVal = $existing.exitCode
                } elseif ($hasState) {
                    $newStatus = $effectiveState
                    $endedVal = if ($newStatus -eq 'running') { $null } elseif ($existing.ended) { $existing.ended } else { $now.ToString('o') }
                    $durVal = if ($newStatus -eq 'running') {
                        $null
                    } elseif ($null -ne $existing.durationSec) {
                        $existing.durationSec
                    } elseif ($null -ne $startDto) {
                        [math]::Round([math]::Max(0, ([datetimeoffset]$now - $startDto).TotalSeconds), 1)
                    } else {
                        0.0
                    }
                    $exitVal = $existing.exitCode
                } else {
                    $newStatus = $existing.status
                    $endedVal = $existing.ended
                    $durVal = $existing.durationSec
                    $exitVal = $existing.exitCode
                }
                $cleanNote = if (-not [string]::IsNullOrWhiteSpace($Note)) { (Clear-ControlChars $Note).Trim() } else { '' }
                $noteVal = if ($cleanNote) { Format-ShortText $cleanNote 200 } else { $existing.note }
                $evVal = if (-not [string]::IsNullOrWhiteSpace($Evidence)) { Resolve-FullPath $Evidence } else { $existing.evidence }
                $updated = [ordered]@{
                    id              = $existing.id
                    status          = $newStatus
                    tool            = $existing.tool
                    job             = $existing.job
                    model           = $existing.model
                    effort          = $existing.effort
                    subject         = $existing.subject
                    cwd             = $existing.cwd
                    started         = $existing.started
                    ended           = $endedVal
                    durationSec     = $durVal
                    exitCode        = $exitVal
                    outputFile      = $existing.outputFile
                    pid             = $existing.pid
                    denied_actions  = $existing.denied_actions
                    conversation_id = $existing.conversation_id
                    note            = $noteVal
                    evidence        = $evVal
                }
                if (-not (Write-RunLine $updated)) {
                    throw 'Could not write the run log, so nothing was logged.'
                }
                Write-Output "Logged $($existing.id)"
            } else {
                $toolNorm = if ($Tool) { $Tool.Trim().ToLowerInvariant() } else { '' }
                if ($toolNorm -notin @('claude', 'agy-swarm', 'agy', 'codex')) {
                    throw 'log needs -Tool claude, agy-swarm, agy or codex.'
                }
                $cleanJob = (Clear-ControlChars $Job).Trim()
                if ([string]::IsNullOrWhiteSpace($cleanJob)) {
                    throw 'log requires -Job <job>.'
                }
                $cleanNote = (Clear-ControlChars $Note).Trim()
                if ([string]::IsNullOrWhiteSpace($cleanNote)) {
                    throw 'log requires -Note "<text>".'
                }
                $now = Get-Date
                $newId = New-RunId
                $evVal = if (-not [string]::IsNullOrWhiteSpace($Evidence)) { Resolve-FullPath $Evidence } else { $null }
                $record = [ordered]@{
                    id              = $newId
                    status          = $effectiveState
                    tool            = $toolNorm
                    job             = $cleanJob
                    model           = ''
                    effort          = ''
                    subject         = Format-ShortText $cleanNote 160
                    cwd             = (Get-Location).ProviderPath
                    started         = $now.ToString('o')
                    ended           = if ($effectiveState -eq 'running') { $null } else { $now.ToString('o') }
                    durationSec     = if ($effectiveState -eq 'running') { $null } else { 0.0 }
                    exitCode        = $null
                    outputFile      = $null
                    pid             = $null
                    denied_actions  = $null
                    conversation_id = $null
                    note            = Format-ShortText $cleanNote 200
                    evidence        = $evVal
                }
                if (-not (Write-RunLine $record)) {
                    throw 'Could not write the run log, so nothing was logged.'
                }
                Write-Output "Logged $newId"
            }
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
                    Assert-SafeOutPath $Out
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
    if ($script:Run) { Complete-Run 'done' 0 '' }
} catch {
    $errMsg = if ($_.Exception.Message) { ($_.Exception.Message -split '\r?\n')[0] } else { '' }
    Complete-Run 'failed' 1 $errMsg
    Write-Error $_.Exception.Message
    exit 1
} finally {
    if ($script:Run -and -not $script:RunClosed) {
        Complete-Run 'interrupted' 1 'Stopped before it finished (Ctrl+C).'
    }
}
