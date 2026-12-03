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
   - **Exact text.** Any words the user will see (slide text, headings, labels, emails, links, names,
     numbers) go in the brief word for word, under an "Exact text" section. Never describe content
     ("a slide about the founders"): agy fills gaps with invented facts that look right. If you don't
     have the facts, ask the user before briefing.
   - Acceptance criteria Claude will check
   - `scripts/trio.ps1 build` appends a footer telling agy to write `[TODO: …]` for any missing fact,
     never to say it works, and to end with "Changed / Not done / Unverified" lists. If you call
     `agy` directly, add that footer yourself.

   **Why agy says "it worked" when it didn't:** in headless mode it can't run, build or open anything,
   so "done" only means "I edited the files". It also reports what it meant to do rather than what it
   did, and it fills missing facts with plausible ones. Treat its report as a list of claims: the check
   below and Codex's test are the evidence.
3. **Dispatch.** From the project folder (use `& "$env:LOCALAPPDATA\agy\bin\agy.exe"` if `agy` is not on `PATH`):
   ```powershell
   agy -p (Get-Content "<brief.md>" -Raw) --mode accept-edits --output-format json --print-timeout 0
   ```
   - Long tasks: run with `run_in_background` and wait for the notification. Do not poll.
   - Keep `conversation_id` from the JSON output for follow-ups.
   - Extra folders: `--add-dir <path>`. Harder tasks: `--effort high`, but only if the current
     model supports it. Otherwise agy stops at once with "--effort is not supported for the current model".
   - Orchestrator models (`agy models` lists them) ignore `--effort`. A planner model plans and an executor
     model writes the code, each with its own effort. Set them once with `/model` in an interactive `agy`
     (Tab switches to the executor), which saves `"orchestrator": {"planner": "Gemini 4 Neon (XHigh)",
     "executor": "Gemini 4 Hydrogen (XHigh)"}` in `~/.gemini/antigravity-cli/settings.json`. agy accepts
     unknown model names there without an error, so copy the names exactly as `/model` shows them.
   - Do not use `--dangerously-skip-permissions` unless the user asks for it on that specific task.
4. **Check in three layers, cheapest first.**
   1. **Script (free):** `scripts/trio.ps1 check -TextFrom <brief.md>` validates JSON, JS syntax,
      `[TODO` markers, and that every visible string and every link comes from the brief. Send
      failures straight back to agy. Don't spend tokens on anything else until this passes.
   2. **Codex (GPT tokens, not Claude's):** for anything beyond a small change, run the review and
      the test from the `codex-reviewer` skill and read only their short reports.
   3. **Claude sign-off:** see step 5.
5. **Review (Claude).** Check the real result, not agy's report: spot-check Codex's findings and
   check the acceptance criteria. Keep it cheap: read text (page text, the JSON, `git diff --stat`)
   rather than taking screenshots, and take screenshots **once, at the end**, of the key screens at
   desktop and mobile width. Never take a screenshot after every step.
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
