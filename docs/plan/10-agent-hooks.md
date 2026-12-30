---
status: todo
priority: 10
summary: Claude Code hooks check each edit as it is made and stop an agent from finishing while the checks fail.
feature: features/testing.md
---

# Agent hooks: check as it writes, not at commit

## Goal

Owner, 2026-12-29: inconsistency. The commit hook only runs when something is committed, and the history is mostly "Pause" and "Update", so long runs of agent work are unchecked; `.claude/` holds one skill and no `settings.json`. `workflow/SKILL.md` says "fix a failure at the step that found it": the cheapest step is the edit itself. Hooks are run by the harness, not by memory or by an agent's goodwill (`update-config` skill).

## Spec

```mermaid
flowchart LR
  edit["Edit / Write on a src or e2e file"] --> post["PostToolUse hook<br/>scripts/agent-check.mjs file"]
  post -->|"eslint on that file fails"| back["stderr to the agent, exit 2:<br/>fix it now"]
  stop["agent tries to stop"] --> end2["Stop hook<br/>pnpm check, pnpm test:changed"]
  end2 -->|"fails"| block["blocked, output shown"]
```

- `.claude/settings.json` (committed, project-wide; `.claude/settings.local.json` stays the owner's):
    - **PostToolUse**, matcher `Edit|Write|MultiEdit`: runs `node scripts/agent-check.mjs` with the hook's JSON on stdin; it reads `tool_input.file_path`, ignores anything outside `src/` or `e2e/` and non-`.ts`/`.svelte`, runs `eslint <file>` (a second or two), and on a finding prints it to stderr and exits 2 so the agent sees it.
    - **Stop**: runs `pnpm check && pnpm test:changed`; a failure exits 2 with the output, which blocks the stop. It honours `stop_hook_active` so a failure it cannot fix never loops forever (one block, then the failure is reported to the owner as not done).
- **Time budget:** the post-edit hook under 3 s on one file; the stop hook is the same two checks the pre-commit already runs. Never `pnpm verify`.
- **Never:** a hook that edits files, bypasses `--no-verify`-style, reads or sends anything off the machine, or hides a failing result. A hook that errors itself (missing script) fails open with a message, not silently.
- **Not built:** a PreToolUse hook that denies edits; an agent that reviews diffs (the `code-review` skill does that on request).

## Tasks

- [ ] Read the Claude Code hooks docs (exact input JSON, exit codes, `stop_hook_active`, matcher syntax) with the `claude-code-guide` agent or `update-config`, and note the version tested in `docs/features/testing.md`.
- [ ] `scripts/agent-check.mjs`: parse the stdin JSON, filter, run eslint on the file, exit 0 or 2; `scripts/agent-check.test.ts` covers an ignored path, a clean file and a violating one (eslint stubbed through a `run` parameter).
- [ ] `.claude/settings.json` with the two hooks (eslint keeps ignoring `.claude/**`).
- [ ] Try it by hand: break a file on purpose, see the message, fix it; leave a type error and try to stop, see the block; say in the Review what was seen.
- [ ] Document in `docs/features/testing.md` (a row in its pipeline) and add the hooks as step 2b in `.claude/skills/workflow/SKILL.md`.

## Verify

- `pnpm vitest --run scripts`, `pnpm lint`, `pnpm verify`.
- By hand, as in the fourth task. Hooks cannot be run from `pnpm verify`: say so in the Review.

## Review
