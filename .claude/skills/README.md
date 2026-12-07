# Project skills

Most of this directory is vendored from [obra/superpowers-skills](https://github.com/obra/superpowers-skills) (MIT — see `LICENSE`), a community-editable skills library for Claude Code covering brainstorming, planning, TDD, systematic debugging, code review, and related collaboration workflows.

One skill comes from elsewhere and is **not** part of that set:

| Skill | Upstream | Licence |
|---|---|---|
| `redesign-existing-projects` | [elayadesign/redesign-skill](https://github.com/elayadesign/redesign-skill) @ `7df13f6` (2026-10-26) | MIT — see the `LICENSE` inside the skill's own directory |

**Locally modified.** That skill's Design Values section has been re-pointed at PinGather's own design system (Inter, lucide-react, this app's tokens, motion and z-index scale) — which is what its own instructions say to do to adapt it. Two audit bullets that named Inter and Lucide directly now defer to Design Values instead, so the audit doesn't contradict them. Re-vendoring from upstream would undo both.

Claude Code auto-discovers these as project skills, so anyone working on this repo with Claude Code gets them automatically — no per-user install needed.

## Structure

Upstream nests each skill under a category folder (`skills/testing/test-driven-development/`, etc.), but Claude Code's project-skill discovery only scans one directory level below `.claude/skills/`. So this copy is **flattened**: every leaf skill directory sits directly under `.claude/skills/` (e.g. `.claude/skills/test-driven-development/`), and the three category-level `ABOUT.md` attribution notes (from `architecture/`, `problem-solving/`, `research/`) are consolidated into `ATTRIBUTION.md`.

## Updating

This is a point-in-time copy, not a live link back to upstream. To pull in newer skills or fixes:

Note the deletion step below: it clears every flat skill directory, which includes
the skills vendored from other upstreams (currently `redesign-existing-projects`).
Re-install those afterwards, or exclude them from the `find`, or a superpowers
refresh will quietly remove them.

```sh
git clone --depth 1 https://github.com/obra/superpowers-skills.git /tmp/superpowers-skills

# Remove the current flat skill dirs, keeping README/ATTRIBUTION/LICENSE/REQUESTS
# and any skill vendored from a different upstream
find .claude/skills -mindepth 1 -maxdepth 1 -type d \
  -not -name redesign-existing-projects -exec rm -rf {} +

# Flatten each category's skills up to .claude/skills/, and re-collect any
# category-level ABOUT.md files into ATTRIBUTION.md before diffing/committing
for cat in /tmp/superpowers-skills/skills/*/; do
  find "$cat" -mindepth 1 -maxdepth 1 -type d -exec mv {} .claude/skills/ \;
done
cp /tmp/superpowers-skills/LICENSE .claude/skills/LICENSE
```

Then re-check for name collisions, rebuild `ATTRIBUTION.md` from any `ABOUT.md` files still under `/tmp/superpowers-skills/skills/*/`, and diff/commit as a normal PR so any local changes to these skills aren't silently clobbered.
