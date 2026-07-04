# ai-guide/ — Steering AI to Use the Knowledge Graph

Folder này chứa toàn bộ cơ chế để AI **ưu tiên đọc graph trước** khi làm việc với codebase, thay vì grep files thủ công.

## Cấu trúc

```
ai-guide/
├── AGENTS.md              ← Nhét vào đầu session AI (CLAUDE.md / AGENTS.md / .cursor/rules)
├── skills/                ← Workflow recipes — AI đọc khi làm task cụ thể
│   ├── codegraph-exploring.md       ← "How does X work?" → dùng query/context tool
│   ├── codegraph-impact-analysis.md ← "What breaks?" → dùng impact tool
│   ├── codegraph-debugging.md       ← "Why fails?" → dùng query/trace tool
│   ├── codegraph-refactoring.md     ← Rename/extract → dùng rename/impact tool
│   ├── codegraph-guide.md           ← Reference tất cả tools/resources
│   └── codegraph-cli.md             ← CLI commands: analyze/status/clean
└── hooks/
    ├── claude/            ← Hook cho Claude Code (PreToolUse + PostToolUse)
    │   ├── codegraph-hook.cjs    ← Hook chính: intercept Grep → inject graph context
    │   ├── hook-lock.cjs         ← Concurrency limiter (max 3 simultaneous)
    │   └── hooks.json            ← Config mẫu cho ~/.claude/settings.json
    └── cursor/            ← Hook cho Cursor (postToolUse)
        ├── codegraph-hook.cjs    ← Hook chính: intercept Shell/Read/Grep
        ├── hook-lock.cjs         ← Concurrency limiter
        └── hooks.json            ← Config mẫu cho ~/.cursor/hooks.json
```

## 4 Lớp Steering

### Lớp 1 — `AGENTS.md` (Prompt injection)
Copy nội dung `AGENTS.md` vào `CLAUDE.md` hoặc `AGENTS.md` ở root repo. Mọi AI session sẽ đọc ngay khi bắt đầu và nhận rule: **MUST run impact analysis trước khi edit bất kỳ symbol nào**.

### Lớp 2 — PreToolUse Hook (Can thiệp real-time — quan trọng nhất)
Khi AI chạy `grep "UserService"`, hook tự động:
1. Bắt được pattern `"UserService"`
2. Chạy `codegraph augment "UserService"` → query graph DB
3. Inject kết quả graph (callers, callees, processes) vào tool response
4. AI thấy CÙNG LÚC: grep result + architectural context

AI không cần biết hook tồn tại — nó luôn nhận được graph data kèm theo.

### Lớp 3 — Skills Files (Workflow recipes)
Đăng ký skills với editor:
- **Claude Code**: đặt vào `.claude/skills/codegraph/`
- **Cursor**: tham chiếu trong `.cursor/rules/`

Skills định nghĩa workflow: "step 1: query graph → step 2: context symbol → step 3: CỦI SAU MỚI đọc source file"

### Lớp 4 — PostToolUse Hook (Giữ index fresh)
Sau mỗi `git commit/merge/pull`, hook so sánh HEAD với `lastCommit` trong index. Nếu lệch → nhắc AI reindex.

## Cách Cài Đặt

### Claude Code

```json
// ~/.claude/settings.json
{
  "hooks": {
    "PreToolUse": [{
      "matcher": "Grep|Glob|Bash",
      "hooks": [{"type": "command", "command": "node /abs/path/to/ai-guide/hooks/claude/codegraph-hook.cjs"}]
    }],
    "PostToolUse": [{
      "matcher": "Bash",
      "hooks": [{"type": "command", "command": "node /abs/path/to/ai-guide/hooks/claude/codegraph-hook.cjs"}]
    }]
  }
}
```

```bash
# Copy skills vào Claude Code
cp -r ai-guide/skills/ ~/.claude/skills/codegraph/

# Copy AGENTS.md vào repo root
cp ai-guide/AGENTS.md ./CLAUDE.md
```

### Cursor

```json
// ~/.cursor/hooks.json
{
  "version": 1,
  "hooks": {
    "postToolUse": [{
      "matcher": "Shell|Read|Grep",
      "command": "node /abs/path/to/ai-guide/hooks/cursor/codegraph-hook.cjs",
      "timeout": 10
    }]
  }
}
```

```
// .cursor/rules/codegraph.mdc
Khi làm bất kỳ task nào: đọc ai-guide/skills/codegraph-guide.md trước.
```

## Adapt cho Tool Mới

Phần cần thay đổi khi xây tool riêng:

1. **Hook files**: Tìm comment `// ADAPT:` trong hook files → thay `codegraph augment` bằng CLI command của tool bạn
2. **`.codegraph/` path**: Trong hook files, `walkForCodeGraphDir` tìm `.codegraph/` → đổi thành tên index dir của tool bạn
3. **`codegraph.json`**: Meta file trong index dir → đổi tên tương ứng
4. **Skills files**: Thay `codegraph://` resource URIs bằng MCP resource URIs của tool bạn
5. **Tool names**: Thay `query`, `context`, `impact` bằng tên MCP tools của tool bạn
