<p align="center"><img src="assets/banner.png" alt="A circle, a square and a triangle on little legs, passing a card along a line" width="100%"></p>

# Trio

By Ayaan Khan ([@Ayaan-software1](https://github.com/Ayaan-software1)).

Trio is a way of splitting coding work between three AI tools so that each does the part it's cheapest or best at:

- Claude Code plans, writes the briefs and signs off.
- Antigravity (`agy`, from Google) writes the code.
- Codex (from OpenAI) reviews what agy wrote, takes over bugs agy can't fix, and draws the images.

The repo holds the two Claude Code skills that set this up, a PowerShell helper that wraps the CLI calls, and a small demo app. The three tools built all of it together, and [docs/build-log.md](docs/build-log.md) records who did what, including the parts that went wrong.

<p align="center"><img src="assets/roles.png" alt="Three stations: a planner with a blueprint, a builder with blocks and a wrench, a reviewer with a checklist and magnifying glass. An arrow loops from the reviewer back to the builder." width="80%"></p>

## Why split it up

Claude's usage limit is the scarce resource. Writing code burns a lot of tokens; planning and checking burn very few. So Claude does the thinking at the start and the checking at the end, and the typing in between runs on two other quotas:

| Role | Tool | Quota | Does |
| --- | --- | --- | --- |
| Architect | Claude Code | Claude | Plans, writes briefs, reads short findings, tests in a real browser, signs off |
| Builder | Antigravity CLI (`agy`) | Google | Writes and edits code from a brief, fixes review findings |
| Reviewer | Codex CLI | ChatGPT | Read-only review of every non-trivial change, escalation debugging, image generation |

A few rules hold it together:

- Briefs are files, not chat. Each one names the files to touch, the files to leave alone, and the acceptance checks.
- Codex writes its findings to a short file. Claude reads that file and never the full console output.
- Claude treats every finding as a claim and checks it against the code before sending it back to agy.
- If agy fails the same bug twice, the bug goes to Codex. If Codex fails too, Claude debugs it directly.
- Neither worker commits, pushes, deploys or deletes anything. The human decides that.

## Setup

You need Windows with PowerShell 7.3 or newer, Claude Code, and accounts for the other two tools.

1. Install [Antigravity](https://antigravity.google). Run `agy` once to sign in, then check headless mode works:
   ```powershell
   & "$env:LOCALAPPDATA\agy\bin\agy.exe" -p "Reply with OK" --output-format json
   ```
2. Install the [Codex](https://developers.openai.com/codex) app or CLI and sign in with ChatGPT. The desktop app keeps `codex.exe` in a versioned folder that isn't on `PATH`. The helper finds it for you, or you can resolve it by hand:
   ```powershell
   (Get-ChildItem "$env:LOCALAPPDATA\OpenAI\Codex\bin\*\codex.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
   ```
3. Copy the two skills into Claude Code:
   ```powershell
   Copy-Item -Recurse skills\* "$HOME\.claude\skills\"
   ```
4. In Claude Code, ask for work the Trio way ("use antigravity for this, codex reviews"). The `antigravity-worker` and `codex-reviewer` skills take it from there.

## The helper script

[`scripts/trio.ps1`](scripts/trio.ps1) wraps the same calls the skills use, so you can run them by hand:

```powershell
pwsh scripts/trio.ps1 build  -Brief brief.md                 # agy writes code from a brief
pwsh scripts/trio.ps1 review -Files app.js,style.css         # Codex reviews, read-only
pwsh scripts/trio.ps1 fix    -Bug "..." -Tried "..."         # Codex takes over a stuck bug
pwsh scripts/trio.ps1 image  -Prompt "..." -Name logo.png    # Codex draws an image
```

Output goes to `.trio/`. `build` exits with an error if agy reports denied actions. That matters because a headless agy run can report `SUCCESS` after writing nothing at all; it happened on the first run of this project.

## The demo: Trio Slides

[`demo/`](demo/) is a small presentation maker in plain HTML, CSS and JavaScript, with no build step and no dependencies.

- Write Markdown on the left. A line with only `---` starts a new slide.
- The preview updates as you type.
- **Present** goes fullscreen. Arrow keys, Space and Page Up/Down move between slides, Home and End jump, Esc leaves.
- **Export PDF** opens the print dialog, with one 16:9 slide per page.
- Two themes, Paper and Ink. Your deck and theme stay in local storage.

To run it, serve the folder and open it in a browser:

```powershell
python -m http.server 8000 --directory demo
```

Then go to http://localhost:8000. The scripts are plain `<script>` tags with no `fetch`, so opening `demo/index.html` straight from disk should work too, but the local server is the setup that was tested.

## Build log

[docs/build-log.md](docs/build-log.md) is the record of how this repo was made: each brief sent to agy, what Codex found, which findings were real, how each bug got fixed, and roughly how long every step took.

## License

Copyright (C) 2026 Ayaan Khan ([@Ayaan-software1](https://github.com/Ayaan-software1)).

Trio is free software under the [GNU General Public License v3.0](LICENSE). You can use it, change it and share it, including commercially. If you share it or anything built from it, you have to:

- keep the credit: "Based on Trio by Ayaan Khan (@Ayaan-software1)" in your README and, if there's a UI, in the UI,
- say what you changed,
- publish your source under the same license.

The exact terms are in [LICENSE](LICENSE) and [NOTICE](NOTICE).
