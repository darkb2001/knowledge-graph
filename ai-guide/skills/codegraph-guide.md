---
name: codegraph-guide
description: "Use when the user asks about CodeGraph itself — available tools, how to query the knowledge graph, MCP resources, graph schema, or workflow reference. Examples: \"What CodeGraph tools are available?\", \"How do I use CodeGraph?\""
---

# CodeGraph Guide

Quick reference for all CodeGraph MCP tools, resources, and the knowledge graph schema.

## Always Start Here

For any task involving code understanding, debugging, impact analysis, or refactoring:

1. **Read `codegraph://repo/{name}/context`** — codebase overview + check index freshness
2. **Match your task to a skill below** and **read that skill file**
3. **Follow the skill's workflow and checklist**

> If step 1 warns the index is stale, run `node .codegraph/run.cjs analyze` in the terminal first.

## Skills

| Task                                         | Skill to read              |
| -------------------------------------------- | -------------------------- |
| Understand architecture / "How does X work?" | `codegraph-exploring`      |
| Blast radius / "What breaks if I change X?"  | `codegraph-impact-analysis`|
| Trace bugs / "Why is X failing?"             | `codegraph-debugging`      |
| Rename / extract / split / refactor          | `codegraph-refactoring`    |
| Tools, resources, schema reference           | `codegraph-guide` (this)   |
| Index, status, clean CLI commands            | `codegraph-cli`            |

## Tools Reference

| Tool             | What it gives you                                                        |
| ---------------- | ------------------------------------------------------------------------ |
| `query`          | Process-grouped code intelligence — execution flows related to a concept |
| `context`        | 360-degree symbol view — categorized refs, processes it participates in  |
| `impact`         | Symbol blast radius — what breaks at depth 1/2/3 with confidence         |
| `trace`          | Shortest path between two symbols — "how does A reach B?" in one call   |
| `detect_changes` | Git-diff impact — what do your current changes affect                    |
| `rename`         | Multi-file coordinated rename with confidence-tagged edits               |
| `cypher`         | Raw graph queries (read `codegraph://repo/{name}/schema` first)          |
| `check`          | Check graph invariants such as circular imports                          |
| `list_repos`     | Discover indexed repos                                                   |

## Resources Reference

Lightweight reads (~100-500 tokens) for navigation:

| Resource                                        | Content                                   |
| ----------------------------------------------- | ----------------------------------------- |
| `codegraph://repo/{name}/context`               | Stats, staleness check                    |
| `codegraph://repo/{name}/clusters`              | All functional areas with cohesion scores |
| `codegraph://repo/{name}/cluster/{clusterName}` | Area members                              |
| `codegraph://repo/{name}/processes`             | All execution flows                       |
| `codegraph://repo/{name}/process/{processName}` | Step-by-step trace                        |
| `codegraph://repo/{name}/schema`                | Graph schema for Cypher                   |

## Graph Schema

**Nodes:** File, Folder, Function, Class, Interface, Method, CodeElement, Community, Process

**Edges (via CodeRelation.type):** CALLS, IMPORTS, EXTENDS, IMPLEMENTS, DEFINES, CONTAINS, MEMBER_OF, HAS_METHOD, HAS_PROPERTY, ACCESSES, METHOD_OVERRIDES, METHOD_IMPLEMENTS, STEP_IN_PROCESS, ENTRY_POINT_OF

Read `codegraph://repo/{name}/schema` before writing Cypher — it is the authoritative schema for the indexed repo.

```cypher
MATCH (caller)-[:CodeRelation {type: 'CALLS'}]->(f:Function {name: "myFunc"})
RETURN caller.name, caller.filePath
```
