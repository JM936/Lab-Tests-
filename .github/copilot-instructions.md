# AI agent instructions (Claude Skills Manager)

This repository deploys **native GitHub Copilot instructions** under `.github/instructions/*.instructions.md`.
When you work on files matching a skill's `applyTo` globs, follow that skill's instruction file fully.

## Installed skills

| Skill | Applies when |
|---|---|
| file-style-conventions | `**/*` — Apply two lightweight file-hygiene conventions when writing or editing files - no emoji characters outside Markdown (.md) files, and YAML files (.yml/.yaml) end with exactly one trailing newline. Use whenever creating or editing non-Markdown files that might contain emoji, or any .yml/.yaml file. |

## How to use in agent mode

1. Prefer instructions whose `applyTo` matches the files you are editing.
2. If multiple match, combine them; if they conflict, ask the user.
3. Do not invent procedures — use the installed `.instructions.md` files.
4. Claude Code skills live under `.claude/skills/`; Copilot uses this folder.
