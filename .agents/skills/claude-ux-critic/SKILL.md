---
name: claude-ux-critic
description: Run an independent, read-only UX logic and copy critique on live UI screenshots and src/ JSX using the local Claude Code CLI (`claude -p`). Use in Stage D1/D4 before marking any UI task Verified.
---

# Claude UX Critic (`claude -p`)

Use the local Claude Code CLI (`claude -p`) as an independent cross-model UX Critic so the model that writes UI code does not grade its own UX decisions.

## Safeguards & Flags (Read-Only Non-Interactive)

Always invoke `claude -p` read-only with tools restricted to file inspection and search:

```powershell
Get-Content -Raw "<prompt-file>" | claude -p --model sonnet --permission-mode plan --tools "Read,Glob,Grep" --no-session-persistence --add-dir "<screenshot-dir>"
```

- **Model selection**: Use `--model sonnet` for routine iterative passes to conserve Claude Opus subscription quota, and `--model opus` for final sign-off or major visual/flow changes.
- `--permission-mode plan` + `--tools "Read,Glob,Grep"`: Prevents any file edits, deletes, or shell execution by the critic.
- **Inline output rule**: Always instruct the prompt: *"Write your complete audit inline in your final response and do NOT call ExitPlanMode or EnterPlanMode."* Otherwise `--permission-mode plan` may buffer the full audit inside a plan block instead of printing it to stdout.
- `--no-session-persistence`: Keeps automated critique runs ephemeral.
- `--add-dir "<screenshot-dir>"`: Grants read access to staged screenshots (`gallery.png`, `library.png`, `dialog.png`, `editor-fill.png`, `editor-templates.png`) inside a dedicated scratch directory.
- Pipe the prompt from a file via stdin (`Get-Content -Raw ... | claude -p ...`) so PowerShell never mangles quotes or newlines.

## 7-Point UX Critic Rubric

Instruct Claude to inspect **both** the staged screenshots (visually via `Read`) and the relevant `src/` JSX/TSX components, arguing explicitly on **UX logic, ergonomics, and copy**:

1. **Redundant or Conflicting Controls**: Duplicate CTAs, overlapping entry points, or placeholder tiles duplicating header actions.
2. **Interaction Patterns**: Native `window.alert` / `window.confirm` instead of custom accessible modals (`role="alertdialog"`), awkward hover-only affordances, or broken keyboard / Escape / focus flows.
3. **User-Facing Copy & Jargon**: Internal implementation terms (e.g., `Typst`, `WASM`, MongoDB/API field names), misleading button labels, or vague empty/error text.
4. **Layout & Information Hierarchy Logic**: Unjustified whitespace or density, primary vs secondary CTA prominence, truncated labels, and element collisions across `1280x800` and `768x1024`.
5. **7-State Completeness**: Default, hover, focus-visible, active, loading, empty, and error feedback.
6. **Form & Editor Ergonomics**: Label clarity, input grouping, save-status transparency, preview sync, and tab/mode switching logic.
7. **Verdict & Prioritized Action List**:
   - Verdict: `PASS` or `CHANGES_REQUESTED`.
   - Findings tagged `P0` (blocking UX/broken flow), `P1` (clear logic/hierarchy/copy flaw), or `P2` (minor polish), each citing exact screen, component file + line, screenshot observation, and concrete fix.
