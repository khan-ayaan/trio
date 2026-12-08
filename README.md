<p align="center"><img src="assets/banner.png" alt="A circle, a square and a triangle on little legs, passing a card along a line" width="100%"></p>

# Trio

By Ayaan Khan ([@khan-ayaan](https://github.com/khan-ayaan)).

Trio is a way of splitting coding work between three AI tools so that each does the part it's cheapest or best at:

- Claude Code plans, writes the briefs and signs off.
- Antigravity (`agy`, from Google) writes the code.
- Codex (from OpenAI) reviews what agy wrote, takes over bugs agy can't fix, and draws the images.

The repo holds the two Claude Code skills that set this up, a PowerShell helper that wraps the CLI calls, and a demo app: Oratis, a slide editor that runs in your browser. The three tools built all of it together, and [docs/build-log.md](docs/build-log.md) records who did what, including the parts that went wrong.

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
3. Copy the skills into Claude Code:
   ```powershell
   Copy-Item -Recurse skills\* "$HOME\.claude\skills\"
   ```
4. In Claude Code, say "set up trio". The `trio-setup` skill checks which tools and models you have, asks which plans you're on, who should write new code (agy, Codex or Claude itself) and when Claude should hand it off (always, ask each time, or only when you say so), and runs one search for the best model for each job: build, review, test, images and bug fixing. It shows you its choice with sources and saves it to `$HOME\.trio\models.json` once you agree. It doesn't search again unless you ask, and reminds you once after 30 days.
5. Ask for work the Trio way ("use antigravity for this, codex reviews"). The `antigravity-worker` and `codex-reviewer` skills take it from there.

Until you run setup, Trio uses the defaults in [`trio.models.json`](trio.models.json), each with its reason and the date it was checked.

## The helper script

[`scripts/trio.ps1`](scripts/trio.ps1) wraps the same calls the skills use, so you can run them by hand:

```powershell
pwsh scripts/trio.ps1 build  -Brief brief.md                 # agy writes code from a brief
pwsh scripts/trio.ps1 review -Files app.js,style.css         # Codex reviews, read-only
pwsh scripts/trio.ps1 fix    -Bug "..." -Tried "..."         # Codex takes over a stuck bug
pwsh scripts/trio.ps1 image  -Prompt "..." -Name logo.png    # Codex draws an image
pwsh scripts/trio.ps1 check  -TextFrom brief.md              # free checks, no AI
pwsh scripts/trio.ps1 test   -TextFrom brief.md -Url http://127.0.0.1:8741/   # check, then Codex smoke test
pwsh scripts/trio.ps1 models                                 # which model each job uses
pwsh scripts/trio.ps1 models set -Job review -CodexModel gpt-6.2-sol -Lock    # your choice, kept
pwsh scripts/trio.ps1 models set -Handoff auto                # new code always goes to the builder
pwsh scripts/trio.ps1 models set -Job build -Tool codex -CodexModel gpt-6.2-sol   # no agy? Codex builds
pwsh scripts/trio.ps1 models set -Swarm off                   # stop suggesting agy /swarm for big tasks
```

Output goes to `.trio/`. `build` exits with an error if agy reports denied actions. That matters because a headless agy run can report `SUCCESS` after writing nothing at all; it happened on the first run of this project.

## Who is working

Every `trio.ps1` job (build, review, test, image, fix, check) writes a line to `.trio/runs.jsonl` when it starts and another when it ends: tool, job, model, effort, duration, exit code and the report file. A run whose process is gone without an end line shows as interrupted.

```powershell
pwsh scripts/trio.ps1 status                    # what is running now, and the last 10 runs
pwsh scripts/trio.ps1 dashboard -Open -Watch    # a page in the browser that updates every 5 seconds
pwsh scripts/trio.ps1 log -Tool claude -Job plan -Note "Wrote the brief"   # log a step Trio did not run
```

Run `status` and `dashboard` from the project folder. In a folder with no log they show the trio repo's own log and say so.

Calls that skip `trio.ps1` (running `agy` or `codex` by hand, or agy Swarm) are not logged unless you add them with `log`: `log -Tool codex -Job review -Note "..." -State running` prints an id, and `log -Id <id> -State done` closes it.

## The design-audit skill

[`skills/design-audit/`](skills/design-audit/) is a usability-first audit for web pages and apps. Claude walks real tasks in a browser at desktop and mobile width, checks accessibility first, and reports at most 15 findings it actually observed, each with a fix. It draws on nine design books, kept as short skill files in [`skills/design-audit/books/`](skills/design-audit/books/): Krug and Nielsen's heuristics, *The Design of Everyday Things*, *Refactoring UI*, web typography, microinteractions, *Lean UX*, Apple's interface guidelines, a design review in the style of Steve Jobs, and the criteria award sites like Awwwards judge by. Codex fact-checked every book file against its source and the wrong claims were fixed. Ask for "a design audit" or "a usability review" to start it.

The book files are adapted from [wondelai/skills](https://github.com/wondelai/skills) (commit `436074a`) under the MIT License; the original notice is in [`skills/design-audit/LICENSE-wondelai`](skills/design-audit/LICENSE-wondelai).

## The demo: Oratis

Try it live at **[trio.ayaankhan.dev](https://trio.ayaankhan.dev)**. Oratis now has its own repo, [khan-ayaan/oratis](https://github.com/khan-ayaan/oratis), which is where it is developed and deployed from; `demo/` here is the version the build log describes.

[`demo/`](demo/) is a slide editor that runs in the browser. It's plain HTML, CSS and JavaScript modules, with no build step, no dependencies and no network requests. The three tools built it together: Claude Code wrote the spec and tested every phase in a browser, agy wrote the code, and Codex reviewed it and made every image in it.

What it does:

- **Home**: start blank, from one of 4 templates (pitch, school project, travel story, product launch), or open one of the 2 showcase decks. A copy you open only shows up under "Your presentations" once you change something. Your decks are listed with rename, duplicate, export and delete. Light, dark or system appearance.
- **Editing**: text, shapes, pictures, tables and charts (bar, line, pie). Move, resize, rotate, snap, nudge with the arrow keys, multi-select, copy and paste, undo and redo for everything. A floating toolbar formats whatever is selected.
- **Design**: 5 slide themes, each with its own background image, plus a solid colour or your own picture per slide. Transitions: fade, push or zoom. Text can carry links (https and email only) that you can click while presenting.
- **Pictures**: upload your own, or pick one of 10 from the built-in image library.
- **Present**: full screen, with arrow keys, B for a black screen, a slide number plus Enter to jump, and Esc to leave. Presenter view opens a second window with the next slide, your notes, a timer and a clock, and the two windows stay in sync.
- **Export**: PDF through the print dialog (one 16:9 slide per page), PNG at 1600×900, and `.oratis.json`, which carries the pictures inside it and imports back as a new deck. Older `.trio.json` files still import.
- **Saving**: decks and pictures stay in your browser (IndexedDB) and save as you work. If the browser can't store them, the app tells you so.
- **Small screens**: on a phone, the slide list becomes a strip under the slide and the tools move to a bar at the bottom.

The showcase deck, **"How Trio was built"**, is the story of this repo told with the editor itself: the roles, the workflow, a table of real bugs Codex caught, and a chart of how long each step took. Every number in it comes from the build log.

The second showcase deck, **"Avtoris: studio intro"**, introduces Avtoris, the studio behind this repo, in its own colours (the Alpine Sand theme) and its own font, Inter Tight, which ships with the app under the SIL Open Font License ([`demo/assets/fonts/OFL.txt`](demo/assets/fonts/OFL.txt)).

To run it, serve the folder and open it in a browser:

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory demo
```

Then go to http://127.0.0.1:8000. It needs the local server: the app uses JavaScript modules, and browsers don't load those from a `file://` page.

## Build log

[docs/build-log.md](docs/build-log.md) is the record of how this repo was made: each brief sent to agy, what Codex found, which findings were real, how each bug got fixed, and roughly how long every step took.

## License

Copyright (C) 2026 Ayaan Khan ([@khan-ayaan](https://github.com/khan-ayaan)).

Trio is free software under the [GNU General Public License v3.0](LICENSE). You can use it, change it and share it, including commercially. If you share it or anything built from it, you have to:

- keep the credit: "Based on Trio by Ayaan Khan (@khan-ayaan)" in your README and, if there's a UI, in the UI,
- say what you changed,
- publish your source under the same license.

Parts by others keep their own licenses: the book files in `skills/design-audit/books/` come from wondelai/skills (MIT, see [`LICENSE-wondelai`](skills/design-audit/LICENSE-wondelai)), and the Inter Tight font is under the SIL Open Font License ([`demo/assets/fonts/OFL.txt`](demo/assets/fonts/OFL.txt)).

The exact terms are in [LICENSE](LICENSE) and [NOTICE](NOTICE).
