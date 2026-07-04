# CodeGraph — AI Agent Instructions

This project uses a **knowledge graph index** of the codebase. Use the CodeGraph MCP tools to understand code, assess impact, and navigate safely instead of grepping through files.

> Index stale? Run `node .codegraph/run.cjs analyze` from the project root.

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `query({search_query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `context({name: "symbolName"})`.

## Never Do

- NEVER edit a function, class, or method without first running `impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit changes without running `detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `codegraph://repo/{name}/context` | Codebase overview, check index freshness |
| `codegraph://repo/{name}/clusters` | All functional areas |
| `codegraph://repo/{name}/processes` | All execution flows |
| `codegraph://repo/{name}/process/{name}` | Step-by-step execution trace |

## Skills

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `ai-guide/skills/codegraph-exploring.md` |
| Blast radius / "What breaks if I change X?" | `ai-guide/skills/codegraph-impact-analysis.md` |
| Trace bugs / "Why is X failing?" | `ai-guide/skills/codegraph-debugging.md` |
| Rename / extract / split / refactor | `ai-guide/skills/codegraph-refactoring.md` |
| Tools, resources, schema reference | `ai-guide/skills/codegraph-guide.md` |
| Index, status, clean CLI commands | `ai-guide/skills/codegraph-cli.md` |
