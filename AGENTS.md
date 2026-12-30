# Coding workflow preference

For new implementation tasks and bug fixes, prefer relevant ECC plugin skills when available and compatible with the user's request and the repository's instructions.

- Use ECC `tdd-workflow` when test-first development fits the task.
- Use ECC `verification-loop` for substantive changes and bug fixes. Follow the repository's documented verification commands and report the checks actually run.

## Personal engineering workflow

For software engineering tasks, automatically read and apply $duong-task-flow from ~/.codex/skills/duong-task-flow/SKILL.md, even when the user does not name it. Match the requested stage, respect explicit instructions and repository rules, and skip unrelated requests.

## Figma links in NoteX

In NoteX Web and EE checkouts (including notex-interface worktrees), any user message containing a Figma design link triggers both reads below, even a URL alone or a preparation-only request. Before asking for clarification, planning, delegating or using Figma, read these files in order:

1. `~/.codex/skills/duong-task-flow/SKILL.md`
2. `~/.codex/skills/notex-figma-to-code/SKILL.md` (fallback if missing: `~/.codex/skills/duong-task-flow/bundled/notex-figma-to-code/SKILL.md`)

Apply only the requested stage. For a bare link with no established task, ask what the user wants after reading both files. Do not infer permission to implement or edit anything from the link alone.

## Orca orchestration

When coordinating with $orchestration or Orca workers, read ~/.agents/orca-models.md before dispatch and apply my standing model selections. These override generic worker defaults only for Orca orchestration.
