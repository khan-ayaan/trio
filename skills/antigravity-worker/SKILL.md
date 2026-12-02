---
name: antigravity-worker
description: Delegate hands-on work (writing code, editing files, bulk changes, boilerplate, research drafts) to the Antigravity CLI (`agy`) so Claude acts only as planner, advisor and reviewer and saves Claude usage. Use when the user says "use antigravity", "give it to agy/gemini", "save usage", or asks Claude to plan/check while something else does the work.
---

# Antigravity as the worker, Claude as planner and checker

`agy` is the Antigravity CLI at `$env:LOCALAPPDATA\agy\bin\agy.exe` (or `agy` on `PATH`), signed in with the user's Google account.
It runs on the user's Google quota, not Claude's. Claude's job: plan, brief, dispatch, review, correct.
Claude does not do the bulk work itself while this mode is in use. `scripts/trio.ps1` in this repo wraps these commands.

## Setup (first time)

1. Install Antigravity from https://antigravity.google and make sure the `agy` CLI exists at `$env:LOCALAPPDATA\agy\bin\agy.exe` (or on `PATH`).
2. Sign in once interactively by running `agy`.
3. Test headless mode:
   ```powershell
   agy -p "Reply with OK" --output-format json
   ```
4. Copy this folder to `~/.claude/skills/antigravity-worker/`.

## Loop

1. **Plan (Claude, cheap).** Read only what you need to understand the task. Decide the steps.
   Split big work into briefs that each have one clear outcome.
2. **Brief.** Write the brief to a file in the scratchpad (avoids shell quoting problems):
   - Goal in 1-2 sentences
   - Exact files/folders to touch, and ones NOT to touch
   - Constraints: style to match, libraries allowed, no new dependencies unless stated
   - **Never commit, push, deploy or delete files.** Leave changes in the working tree.
   - agy in print mode cannot ask for permission, so shell commands are auto-denied. Tell it to use file tools only, and check `denied_actions` in the JSON: a run can say SUCCESS and still have written nothing.
   - Acceptance criteria Claude will check
   - "When done, reply with: the list of files you changed and one line per change."
3. **Dispatch.** From the project folder (use `& "$env:LOCALAPPDATA\agy\bin\agy.exe"` if `agy` is not on `PATH`):
   ```powershell
   agy -p (Get-Content "<brief.md>" -Raw) --mode accept-edits --output-format json --print-timeout 0
   ```
   - Long tasks: run with `run_in_background` and wait for the notification. Do not poll.
   - Keep `conversation_id` from the JSON output for follow-ups.
   - Extra folders: `--add-dir <path>`. Harder tasks: `--effort high`.
   - Do not use `--dangerously-skip-permissions` unless the user asks for it on that specific task.
4. **Codex review (second opinion).** For anything beyond a small change, run the Codex review
   from the `codex-reviewer` skill first and read only its short findings file.
5. **Review (Claude).** Check the real result, not agy's report: spot-check Codex's findings,
   look at the changed files, run build/tests/lint yourself, check the acceptance criteria.
6. **Correct.** Send fixes back to the same conversation instead of fixing yourself:
   `agy -p "<what's wrong + exact fix wanted>" --conversation <id> --mode accept-edits`.
   Small one-line fixes are cheaper to just do directly.
   **If agy fails the same bug twice, escalate that bug to Codex** (`codex-reviewer` skill, section 2).
7. **Report** to the user: what was done, what you verified, anything still open.

## When NOT to delegate
- Tiny edits (faster to do directly than to brief).
- Anything needing Claude-only tools (artifacts, connectors, browser, memory).
- Decisions that belong to the user: ask the user, not agy.

## Project rules still apply
Any project rules the user has (for example: never commit without asking) bind the worker too. Put them in the brief.
