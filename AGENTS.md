# Agent Guidelines — Personal Finance Manager (Moneta)

## Pre-Commit Review Enforcement (`noslop`)

This repository uses `noslop` to enforce pre-commit review checks declared in `.noslop.toml`.

### Environment
Set `NOSLOP_ACTOR` in your shell before committing or acknowledging checks:
```powershell
$env:NOSLOP_ACTOR = "antigravity"
```

### Resolving Blocked Commits
If `git commit` is blocked by a `noslop` check:
1. Read the check ID (e.g., `PFM-1`) and its review requirement from the hook output or `noslop check list`.
2. Actually verify the requirement against your staged changes.
3. Acknowledge the check with a clear explanation of what you verified:
   ```powershell
   noslop ack <ID> -m "<reason>"
   ```
4. Re-run `git commit`.
