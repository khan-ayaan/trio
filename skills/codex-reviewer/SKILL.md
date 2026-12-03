---
name: codex-reviewer
description: Use the Codex CLI (OpenAI, signed in via ChatGPT) as an independent second-opinion reviewer of a diff after Antigravity (`agy`) finishes, as the escalation debugger when agy fails to fix a bug twice, and to generate images for projects. Saves Claude usage because Claude reads Codex's short findings instead of the whole diff. Use when the user says "codex review", "ask codex", "second opinion", or alongside the antigravity-worker skill.
---

# Codex: reviewer and escalation debugger

Roles: **Claude** = architect/manager (plan, brief, final sign-off). **Antigravity (`agy`)** = main builder.
**Codex** = independent reviewer and specialist for bugs agy cannot crack. `scripts/trio.ps1` in this repo wraps these commands.

## Setup (first time)

1. Install the Codex desktop app or the Codex CLI from https://developers.openai.com/codex and sign in with a ChatGPT account.
2. Resolve the binary with the `Get-ChildItem` line below (or use `codex` directly if it is on `PATH`).
3. Test headless mode:
   ```powershell
   codex exec --skip-git-repo-check -s read-only "Reply with OK"
   ```
4. Copy this folder to `~/.claude/skills/codex-reviewer/`.

## Model and effort per job
`scripts/trio.ps1` takes these from `$HOME\.trio\models.json` (the user's choice, made with the
`trio-setup` skill) or else `trio.models.json` (the defaults below). See the current ones with
`pwsh scripts/trio.ps1 models`; pass `-CodexModel` / `-CodexEffort` to override one run. Calling
`codex` directly, add `-m <model> -c 'model_reasoning_effort="<effort>"'` right after `exec`.

| Job | Model | Effort | Why |
|---|---|---|---|
| Review | `gpt-6.2-sol` | medium | Everyday coding model, cheaper per token than Astra |
| Test | `gpt-6.2-sol` | low | Runs a script and reports; little thinking needed |
| Images | `gpt-6.2-sol` | low | The image tool does the work, not the chat model |
| Escalation fix | `gpt-6.2-astra` | high | Hard bugs across files; rare, so the cost is fine |

Never use xhigh or above unless the user asks. GPT-6.1 Sol scored about the same as GPT-6.2
Astra on the Artificial Analysis Coding Agent Index at a third of the cost (Dec 2026), so
don't use Astra as the default.

## Finding the binary
When installed via the Codex desktop app on Windows, Codex is not on `PATH` and its folder name changes on app updates. If `codex` is not on `PATH`, resolve it with:
```powershell
$codex = (Get-ChildItem "$env:LOCALAPPDATA\OpenAI\Codex\bin\*\codex.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
```
If neither `PATH` nor that location has Codex, tell the user Codex is not available and continue without it.
Always pass `-o <scratchpad file>` and read that file. Codex's console output is long; do not read it.
Use a new output file name per run (or check `$LASTEXITCODE` and the file's timestamp), so a failed
run can't leave you reading an old findings file. `scripts/trio.ps1` does both and keeps the console
output in `<file>.log` for when something goes wrong.

## 1. Review after agy (default step before Claude's final check)
Git repo with uncommitted changes (built-in review, no custom instructions; `--uncommitted` and a `[PROMPT]` cannot be combined):
```powershell
& $codex exec review --uncommitted -o "<scratch>\codex-review.md" *> $null
```
Git repo when passing acceptance criteria or custom instructions (use `exec -s read-only` and tell Codex to read `git status` and `git diff`):
```powershell
& $codex exec -s read-only --skip-git-repo-check --ephemeral -C "<project>" -o "<scratch>\codex-review.md" "Review the uncommitted changes in this repository (use git status and git diff, including untracked files). Acceptance criteria: <acceptance criteria>. Focus on bugs, edge cases and security issues. Short bulleted findings, most severe first, each with file:line. Say NO ISSUES if none. Do not edit anything." *> $null
```
Not a git repo: use `exec` read-only and name the files agy changed:
```powershell
& $codex exec -s read-only --skip-git-repo-check --ephemeral -C "<project>" -o "<scratch>\codex-review.md" "Review these files for bugs, edge cases, security issues: <files>. Context: <what changed and why>. Short bulleted findings, most severe first, file:line. Do not edit anything." *> $null
```
Then Claude:
- Treats findings as claims, not facts. Spot-check each serious one against the code before acting.
- Sends real issues back to agy (same conversation) to fix. Drops false positives.
- Runs build/tests itself for the final sign-off.

## 1b. Test after agy (script first, then Codex; Claude reads 15 lines)
```powershell
pwsh -File scripts/trio.ps1 test -TextFrom <brief.md> [-Files a,b] [-Url http://127.0.0.1:<port>/] -Out .trio/codex-test.md
```
- The free script check runs first (JSON, JS syntax, `[TODO`, text and links against the brief).
  If it fails, Codex is not called and no GPT tokens are spent.
- Then Codex (read-only, `gpt-6.2-sol` low) uses `node` fetch to confirm the URL and every file the
  changes reference return HTTP 200, and reads the changed files for runtime errors (bad paths,
  undefined names, missing elements, handlers never attached). It replies in at most 15 lines starting with
  PASS or FAIL. Start the local server yourself first. Tested Dec 2026: about 80 s per run.
- **What Codex cannot do headless:** it has no browser tool, and its sandbox cannot start `pwsh`
  (installed as a Store app), but it can run `node`. So layout problems (overlap, cut-off text, mobile
  width) still need Claude's final look: desktop and mobile screenshots, once, at the end.

## 2. Escalation: agy failed to fix a bug twice
Hand that one bug to Codex instead of spending Claude tokens on it:
```powershell
& $codex exec -s workspace-write --skip-git-repo-check -C "<project>" -o "<scratch>\codex-fix.md" "Bug: <exact error/output>. Repro: <command>. What was already tried: <agy's two attempts>. Find the root cause and fix it with the smallest change. Do not commit, push, deploy or delete files. Reply with root cause, files changed, and how you verified." *> $null
```
Claude then verifies the fix itself (rerun the repro / tests). If Codex also fails, Claude
takes over and debugs directly. Do not loop a third tool.

## 3. Parallel builder (optional, only when it clearly helps)
If a feature has two independent parts that touch **different files** (for example UI vs API), Claude may
send one to agy and the other to Codex (`-s workspace-write`) at the same time, both in background.
Never give both workers the same files. Review each part separately afterwards.

## 4. Image generation (when the user wants images made)
Codex has image generation built in (works headless, about 3 minutes per image, default 1536x1024 PNG). It uses the user's ChatGPT quota, not Claude's.
```powershell
& $codex exec -s workspace-write --skip-git-repo-check --ephemeral -C "<output folder>" -o "<scratch>\codex-img.md" "Generate one image: <subject, style, mood, colours, composition, 'no text'>. Do not commit, push, deploy or delete files. Save it in the current folder as <name>.png. Reply with the file path and pixel size." *> $null
```
- One image per call. For several images, run several calls in the background (each takes minutes).
  Give each call its own background command. PowerShell `Start-Job` jobs die when the shell that
  started them exits, so they can vanish silently.
- Claude writes the prompt (match the project's look: palette, style, aspect ratio) and looks at
  every result (read the PNG) before using it. Regenerate with a sharper prompt if it is off.
- Save into a scratch/staging folder first; only move into the project after Claude has checked it.
- Good for: illustrations, backgrounds, icons-as-images, mockup filler, mood images, placeholders.
- **AI images are not a stand-in for real photos of a real business** where authentic photography is expected; ask the user before using generated images there.
- Do not ask for real people, logos/brands of others, or copyrighted characters.

## Rules for every Codex call
- Default sandbox `read-only` for reviews; `workspace-write` only for escalation, parallel builds, or image generation.
- Never use `--dangerously-bypass-approvals-and-sandbox` unless the user asks for it on that specific task.
- Never commit, push, deploy or delete files. Any project rules the user has (for example: never commit without asking) bind the worker too. Put them in the brief.
- Long runs: `run_in_background`, wait for the notification, do not poll.
- Skip Codex review for tiny changes; it is not worth the round trip.
