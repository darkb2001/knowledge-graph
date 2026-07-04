---
name: codegraph-cli
description: "Use when the user needs to run CodeGraph CLI commands like analyze/index a repo, check status, or clean the index. Examples: \"Index this repo\", \"Reanalyze the codebase\", \"Check index status\""
---

# CodeGraph CLI Commands

Commands below use `node .codegraph/run.cjs <command>` — the project-local runner dropped next to the index by `codegraph analyze`.

> **Not analyzed yet?** Run `npx codegraph analyze` from the project root to generate the index and the local runner.

## Commands

### analyze — Build or refresh the index

```bash
node .codegraph/run.cjs analyze
```

Run from the project root. This parses all source files, builds the knowledge graph, writes it to `.codegraph/`, and generates context files.

| Flag               | Effect                                                           |
| ------------------ | ---------------------------------------------------------------- |
| `--force`          | Force full re-index even if up to date                           |
| `--embeddings`     | Enable embedding generation for semantic search (off by default) |
| `--skip-embeddings`| Skip embedding generation (faster)                              |

**When to run:** First time in a project, after major code changes, or when `codegraph://repo/{name}/context` reports the index is stale.

### status — Check index freshness

```bash
node .codegraph/run.cjs status
```

Shows whether the current repo has a CodeGraph index, when it was last updated, and symbol/relationship counts.

### clean — Delete the index

```bash
node .codegraph/run.cjs clean
```

Deletes the `.codegraph/` directory and unregisters the repo from the global registry.

| Flag      | Effect                                            |
| --------- | ------------------------------------------------- |
| `--force` | Skip confirmation prompt                          |
| `--all`   | Clean all indexed repos, not just the current one |

### list — Show all indexed repos

```bash
node .codegraph/run.cjs list
```

Lists all repositories registered in `~/.codegraph/registry.json`.

## After Indexing

1. **Read `codegraph://repo/{name}/context`** to verify the index loaded
2. Use the other CodeGraph skills (`exploring`, `debugging`, `impact-analysis`, `refactoring`) for your task

## Troubleshooting

- **"Not inside a git repository"**: Run from a directory inside a git repo
- **Index is stale after re-analyzing**: Restart the IDE to reload the MCP server
- **Embeddings slow**: Omit `--embeddings` (it's off by default)
