---
name: trio-setup
description: First-run setup and model refresh for Trio. Finds out which tools and plans the user has, runs one research agent to pick the best model for each Trio job (build, review, test, images, bug fixing) from Artificial Analysis, vendor docs and recent reviews, shows the choice and saves it once the user agrees. Use the first time someone uses Trio, when `trio.ps1` warns that the model choices are over 30 days old, or when the user says "set up trio", "refresh models", "which models should trio use".
---

# Trio setup: pick the models once, then leave them alone

Trio uses three tools: Claude plans and checks, agy (Antigravity) builds, Codex reviews, tests, fixes
hard bugs and draws images. Which model each job uses lives in two files:

- `trio.models.json` in the repo: the defaults, with a reason and a date for each.
- `$HOME\.trio\models.json`: the user's own choice. It wins over the defaults, job by job.

This skill fills in the user's file. It searches the web **once**, during setup or when the user
asks for a refresh, never on its own.

## 1. Find out what the user has

```powershell
pwsh scripts/trio.ps1 models detect
```
This writes `.trio/detected.json`: whether agy and Codex are installed, the models `agy models`
lists (that list already reflects the user's Google plan), and which Codex models answer a test
call. Each Codex test costs a few tokens on the user's ChatGPT plan.

The plan names can't be detected, so ask with one AskUserQuestion call, one question per tool that
is installed (skip a tool that isn't):
- **Claude:** Free, Pro, Max, Team or Enterprise. On Pro, Trio hands off as much as possible to agy
  and Codex. On Max, Claude may do small and medium changes itself.
- **ChatGPT (for Codex):** Free or Go, Plus, Pro, Business or Enterprise.
- **Google (for agy):** free, Google AI Pro, Google AI Ultra.

In the same AskUserQuestion call, ask the two hand-off questions. The user decides; Claude only
recommends:
- **Who writes new code?** Offer only what is installed: agy, Codex, or "Claude itself". Recommend
  agy if it is installed (it runs on the Google quota), else Codex. On Claude Max, "Claude itself" is
  a fair choice for small projects.
- **When should Claude hand off?** `auto` (always, without asking), `ask` (Claude asks at the start
  of each task), `manual` (only when I say "use trio"). Recommend `auto` on Claude Free or Pro,
  `ask` otherwise.

If they pick "Claude itself", set `handoff` to `manual` and keep the build job as it is.

If agy is installed, ask one more question in the same call:
- **Big tasks: suggest agy Swarm?** `suggest` (Claude suggests `/swarm` when a task is big and splits
  into separate parts; you start it in agy, and it uses Google quota much faster) or `off`.
  Recommend `suggest` on Google AI Pro or Ultra, `off` on the free plan. Without agy, set `off`.

## 2. One research agent

Start one agent with the Agent tool, `model: "sonnet"` to save the user's Claude usage, and this
prompt (fill in the brackets):

> Pick the best model for each job in a three-tool coding setup, for this user only.
> Plans: Claude [plan], ChatGPT [plan], Google [plan].
> Models this user can actually run: agy [list from detected.json]; Codex [models whose probe worked].
> Jobs:
> - build ([agy or Codex]): writes most of the code from written briefs (agy can't run shell
>   commands; Codex can).
> - review (Codex): reads a diff and reports bugs, at most 15 lines.
> - test (Codex): runs a script, fetches local URLs with node, reads files for runtime errors.
> - image (Codex): writes the prompt for Codex's built-in image tool.
> - fix (Codex): takes over a bug the builder failed to fix twice.
> Sources, in this order: Artificial Analysis (artificialanalysis.ai: Coding Agent Index, the
> intelligence and cost pages); the vendors' own model pages (OpenAI Codex models, Google
> Antigravity models); then at most three recent reviews from the last 3 months. When sources
> disagree, say so.
> The user chose [agy / Codex] as the builder: pick the build model for that tool.
> Rules: recommend only models from the lists above. If no benchmark or vendor page gives evidence
> that a different model is better for a job, keep the current setting for that job and say
> "kept: no evidence"; "cheaper" alone is not a reason to switch a tested default. Prefer the cheapest model and effort that does
> the job well, because each plan has usage limits. Never recommend xhigh or higher effort as a
> default, except for build on agy (see below). Keep build on an Orchestrator model if the list
> has one; don't swap it for a single model. If a better model exists that the user's plan doesn't include, mention it in one line,
> but don't pick it.
> Reply with only:
> 1. A table: job, tool, model, effort, one-line reason.
> 2. A JSON block: {"plans": {"claude": "...", "chatgpt": "...", "google": "..."}, "handoff": "[the user's choice]", "swarm": "[suggest or off]", "sources": ["<urls you used>"], "jobs": {"<job>": {"tool": "...", "model": "...", "effort": "...", "reason": "..."}}}
> 3. The sources list.

If the agent fails or there is no internet, keep the repo defaults and tell the user so in one line.

### Build on agy: the Orchestrator at XHigh (recommended, the user confirms)
If agy builds and `agy models` lists an Orchestrator, recommend it for build with both halves at
XHigh: the planner (Neon) plans the change, the executor (Hydrogen) writes the code. This is the one
place Trio recommends XHigh, because it runs on the Google quota, not Claude's or ChatGPT's, and the
builder writes most of the code, so its quality matters most. Ask in the same question as step 3:
"agy builds with the Orchestrator, planner and executor both on XHigh. Best results, but slower and
uses more of your Google quota. Keep that, or use a lighter setting?"

Orchestrators ignore `--effort`; their effort lives in `~/.gemini/antigravity-cli/settings.json`:
```json
"model": "Orchestrator (Neon)",
"orchestrator": { "planner": "Gemini 4 Neon (XHigh)", "executor": "Gemini 4 Hydrogen (XHigh)" }
```
Read that file and show the user what is set. If the effort isn't what they chose, ask them to set
it once in an interactive `agy` with `/model` (Tab switches to the executor). Don't write the names
yourself: agy accepts misspelled names without an error and silently falls back.

Don't lock the build job for the user. A refresh may still suggest something better; it only
changes with their yes.

## 3. Ask once, then save

Show the user the agent's table with its sources, side by side with the current setting for each job,
and ask once: **"Use these, or change any?"**
- If they change a job, edit that job in the JSON. If the agent picked a Codex model that wasn't
  probed, check it first: `pwsh scripts/trio.ps1 models detect -Candidates <model>`.
- Write the JSON to `.trio/models-research.json` and save it:
  ```powershell
  pwsh scripts/trio.ps1 models save -From .trio/models-research.json
  ```
  Jobs the user locked are kept as they are.
- Show the final table (`pwsh scripts/trio.ps1 models`) and say how to change it later.

## The user stays in control
- Change when Claude hands off: `pwsh scripts/trio.ps1 models set -Handoff auto` (or `ask`, `manual`)
- Swarm suggestions for big tasks on or off: `pwsh scripts/trio.ps1 models set -Swarm suggest` (or `off`)
- Change who builds: `pwsh scripts/trio.ps1 models set -Job build -Tool codex -CodexModel <model> -CodexEffort medium`
  (back to agy: `-Tool agy -Model <agy model>`)
- Change one job: `pwsh scripts/trio.ps1 models set -Job review -CodexModel <model> -CodexEffort medium`
- Lock it so a refresh never touches it: add `-Lock` (and `-Unlock` to undo).
- One run only: `-CodexModel` / `-CodexEffort` on `review`, `test`, `image` or `fix`, and `-Model` /
  `-Effort` on `build`.
- Claude's own model can't be set by Trio: the user picks it in the Claude app or with `/model`.

## Refresh
Same steps 1 to 3, only when the user asks or after `trio.ps1` prints its 30-day reminder. Never
change a saved choice without the user's yes.
