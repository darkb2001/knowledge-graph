# CodeGraph — Cấu trúc Source Code

> 278 files — lõi xử lý knowledge graph cho Java / Python / JavaScript / TypeScript  
> Không có CLI, MCP server, HTTP server, Web UI React — chỉ thuần engine xử lý.

---

## Tổng quan

```
knowledge-graph/
├── design.html                        ← UI reference (HTML/CSS thuần, mở thẳng browser)
├── STRUCTURE.md                       ← file này
│
├── codegraph-shared/                  ← Shared types, schema, scope-resolution model
│   └── src/
│       ├── index.ts
│       ├── languages.ts               ← danh sách ngôn ngữ hỗ trợ
│       ├── language-detection.ts      ← detect ngôn ngữ từ file extension
│       ├── mro-strategy.ts            ← chiến lược Method Resolution Order
│       ├── pipeline.ts                ← interface định nghĩa pipeline
│       ├── graph/
│       │   └── types.ts               ← GraphNode, GraphRelationship, NodeLabel types
│       ├── lbug/
│       │   └── schema-constants.ts    ← hằng số schema LadybugDB
│       └── scope-resolution/          ← model giải quyết scope (dùng chung toàn bộ)
│           ├── types.ts
│           ├── scope-id.ts
│           ├── scope-tree.ts
│           ├── symbol-definition.ts
│           ├── reference-site.ts
│           ├── parsed-file.ts
│           ├── def-index.ts
│           ├── evidence-weights.ts
│           ├── finalize-algorithm.ts
│           ├── language-classification.ts
│           ├── method-dispatch-index.ts
│           ├── module-scope-index.ts
│           ├── origin-priority.ts
│           ├── position-index.ts
│           ├── qualified-name-index.ts
│           ├── resolve-type-ref.ts
│           └── registries/
│               ├── class-registry.ts
│               ├── context.ts
│               ├── evidence.ts
│               ├── field-registry.ts
│               ├── lookup-core.ts
│               ├── lookup-qualified.ts
│               ├── macro-registry.ts
│               ├── method-registry.ts
│               └── tie-breaks.ts
│
└── codegraph/                         ← Engine chính
    ├── src/
    │   ├── config/
    │   │   ├── ignore-service.ts      ← quy tắc ignore file/folder
    │   │   └── supported-languages.ts ← cấu hình ngôn ngữ được hỗ trợ
    │   │
    │   ├── types/
    │   │   └── pipeline.ts            ← types cho pipeline
    │   │
    │   ├── lib/
    │   │   └── utils.ts               ← utility functions chung
    │   │
    │   ├── storage/                   ← lưu trữ file-level
    │   │   ├── file-hash.ts           ← tính hash file để detect thay đổi
    │   │   ├── git.ts                 ← đọc thông tin git (HEAD, diff)
    │   │   ├── parse-cache.ts         ← cache kết quả parse
    │   │   ├── parsedfile-store.ts    ← lưu trữ parsed file
    │   │   └── scope-index-store.ts   ← lưu trữ scope index
    │   │
    │   └── core/
    │       ├── run-analyze.ts         ← ORCHESTRATOR CHÍNH: chạy toàn bộ pipeline
    │       ├── logger.ts              ← logging
    │       ├── embedding-mode.ts      ← chế độ embedding (local/remote/off)
    │       │
    │       ├── graph/                 ← KnowledgeGraph in-memory model
    │       │   ├── graph.ts           ← class KnowledgeGraph
    │       │   ├── types.ts           ← Node/Edge types
    │       │   └── import-cycles.ts   ← phát hiện circular imports
    │       │
    │       ├── tree-sitter/           ← Tree-sitter parser setup
    │       │   ├── parser-loader.ts   ← load grammar theo ngôn ngữ
    │       │   ├── safe-parse.ts      ← parse an toàn với timeout/error handling
    │       │   └── vendored-grammars.ts ← đăng ký vendored grammars
    │       │
    │       ├── embeddings/            ← Vector embeddings cho semantic search
    │       │   ├── index.ts
    │       │   ├── types.ts
    │       │   ├── config.ts          ← cấu hình embedding model
    │       │   ├── embedder.ts        ← interface embedder
    │       │   ├── embedding-pipeline.ts ← pipeline tạo embeddings
    │       │   ├── chunker.ts         ← chia code thành chunks
    │       │   ├── character-chunk.ts ← chunk theo ký tự
    │       │   ├── text-generator.ts  ← sinh text từ AST node
    │       │   ├── structural-extractor.ts ← trích xuất cấu trúc để embed
    │       │   ├── ast-utils.ts       ← AST utilities cho embeddings
    │       │   ├── exact-search.ts    ← tìm kiếm chính xác
    │       │   ├── line-index.ts      ← index theo dòng
    │       │   ├── server-mapping.ts  ← mapping đến embedding server
    │       │   ├── runtime-support.ts ← kiểm tra runtime support
    │       │   ├── hf-env.ts          ← HuggingFace environment
    │       │   ├── http-client.ts     ← HTTP client cho remote embeddings
    │       │   ├── onnxruntime-common-resolver.ts ← ONNX runtime resolver
    │       │   └── onnxruntime-node-resolver.ts   ← ONNX Node.js resolver
    │       │
    │       ├── search/                ← BM25 + Hybrid search
    │       │   ├── bm25-index.ts      ← BM25 full-text index
    │       │   ├── fts-indexes.ts     ← FTS5 index builders
    │       │   ├── fts-schema.ts      ← schema cho FTS tables
    │       │   ├── hybrid-search.ts   ← kết hợp BM25 + semantic (RRF)
    │       │   └── phase-timer.ts     ← đo thời gian từng phase search
    │       │
    │       ├── lbug/                  ← LadybugDB (graph database) adapter
    │       │   ├── lbug-adapter.ts    ← ADAPTER CHÍNH: đọc/ghi graph DB
    │       │   ├── lbug-config.ts     ← cấu hình kết nối LadybugDB
    │       │   ├── schema.ts          ← DDL tạo tables/indexes
    │       │   ├── csv-generator.ts   ← bulk import qua CSV
    │       │   ├── pool-adapter.ts    ← connection pool
    │       │   ├── conn-lock.ts       ← lock cho concurrent access
    │       │   ├── extension-loader.ts ← load DB extensions
    │       │   ├── native-check.ts    ← kiểm tra native bindings
    │       │   ├── query-params.ts    ← tham số cho Cypher queries
    │       │   ├── query-result-utils.ts ← utilities xử lý query results
    │       │   ├── rel-pair-routing.ts ← routing relationship pairs
    │       │   ├── shutdown-helpers.ts ← graceful shutdown
    │       │   ├── sidecar-recovery.ts ← recovery sau crash
    │       │   ├── wal-checkpoint-driver.ts ← WAL checkpoint management
    │       │   └── wal-driver-state.ts ← WAL driver state
    │       │
    │       ├── incremental/           ← Incremental re-indexing
    │       │   ├── shadow-candidates.ts ← xác định file cần re-index
    │       │   └── subgraph-extract.ts  ← trích xuất subgraph để update
    │       │
    │       └── ingestion/             ← PIPELINE 14 PHA — trái tim của engine
    │           │
    │           ├── pipeline.ts                ← định nghĩa DAG pipeline
    │           ├── pipeline-phases/           ← 14 phases
    │           │   ├── index.ts               ← export tất cả phases
    │           │   ├── types.ts               ← types cho phases
    │           │   ├── registry.ts            ← đăng ký phases
    │           │   ├── runner.ts              ← chạy phases theo thứ tự topo
    │           │   ├── scan.ts                ← Phase 1: quét file tree
    │           │   ├── structure.ts           ← Phase 2: tạo File/Folder nodes
    │           │   ├── parse.ts               ← Phase 3: Tree-sitter AST parsing
    │           │   ├── parse-impl.ts          ← implementation chi tiết parse
    │           │   ├── cross-file.ts          ← Phase 4: cross-file type propagation
    │           │   ├── prune-local-symbols.ts ← Phase 5: xóa inert local vars
    │           │   ├── mro.ts                 ← Phase 6: Method Resolution Order
    │           │   ├── communities.ts         ← Phase 7: Leiden clustering
    │           │   └── processes.ts           ← Phase 8: trace execution flows
    │           │
    │           ├── model/                     ← Semantic model (symbol store)
    │           │   ├── index.ts
    │           │   ├── semantic-model.ts      ← MODEL CHÍNH: lưu tất cả symbols
    │           │   ├── symbol-table.ts        ← bảng tra cứu symbols
    │           │   ├── type-registry.ts       ← registry kiểu dữ liệu
    │           │   ├── method-registry.ts     ← registry methods
    │           │   ├── field-registry.ts      ← registry fields
    │           │   ├── owned-members-lookup.ts ← tra cứu members của class
    │           │   ├── registration-table.ts  ← bảng đăng ký symbols
    │           │   ├── resolve.ts             ← giải quyết references
    │           │   └── scope-resolution-indexes.ts ← indexes cho scope resolution
    │           │
    │           ├── scope-resolution/          ← Giải quyết call/import/access
    │           │   ├── contract/
    │           │   │   └── scope-resolver.ts  ← interface ScopeResolver
    │           │   ├── workspace-index.ts     ← index toàn workspace
    │           │   ├── resolution-outcome.ts  ← kết quả resolution
    │           │   ├── graph-bridge/          ← bridge từ resolution sang graph edges
    │           │   │   ├── callee-id-sink.ts
    │           │   │   ├── edges.ts
    │           │   │   ├── ids.ts
    │           │   │   ├── imports-to-edges.ts
    │           │   │   ├── method-dispatch.ts
    │           │   │   ├── node-lookup.ts
    │           │   │   └── references-to-edges.ts
    │           │   ├── passes/                ← các pass giải quyết
    │           │   │   ├── compound-receiver.ts    ← x.y.z() chaining
    │           │   │   ├── free-call-fallback.ts   ← fallback cho free calls
    │           │   │   ├── imported-return-types.ts ← return types từ imports
    │           │   │   ├── mro.ts                  ← MRO pass
    │           │   │   ├── overload-narrowing.ts   ← thu hẹp overloads
    │           │   │   └── receiver-bound-calls.ts ← obj.method() calls
    │           │   ├── pipeline/              ← pipeline của scope resolution
    │           │   │   ├── phase.ts
    │           │   │   ├── reconcile-ownership.ts
    │           │   │   ├── registry.ts
    │           │   │   ├── run.ts
    │           │   │   └── validate-bindings-immutability.ts
    │           │   └── scope/
    │           │       ├── namespace-targets.ts
    │           │       └── walkers.ts
    │           │
    │           ├── languages/                 ← Language-specific extractors
    │           │   ├── index.ts
    │           │   ├── java.ts                ← Java language entry
    │           │   ├── java/
    │           │   │   ├── index.ts
    │           │   │   ├── query.ts           ← Tree-sitter queries cho Java
    │           │   │   ├── captures.ts        ← xử lý captures từ query
    │           │   │   ├── interpret.ts       ← interpret AST nodes
    │           │   │   ├── scope-resolver.ts  ← Java scope resolver
    │           │   │   ├── import-target.ts   ← xử lý Java imports
    │           │   │   ├── import-decomposer.ts ← phân tích import paths
    │           │   │   ├── receiver-binding.ts  ← bind receiver types
    │           │   │   ├── merge-bindings.ts    ← merge binding results
    │           │   │   ├── arity.ts             ← số lượng tham số
    │           │   │   ├── arity-metadata.ts    ← metadata về arity
    │           │   │   ├── cache-stats.ts       ← thống kê cache
    │           │   │   ├── package-siblings.ts  ← Java package members
    │           │   │   └── simple-hooks.ts      ← lifecycle hooks
    │           │   ├── python.ts              ← Python language entry
    │           │   ├── python/
    │           │   │   ├── index.ts
    │           │   │   ├── query.ts
    │           │   │   ├── captures.ts
    │           │   │   ├── interpret.ts
    │           │   │   ├── scope-resolver.ts
    │           │   │   ├── import-target.ts
    │           │   │   ├── import-decomposer.ts
    │           │   │   ├── receiver-binding.ts
    │           │   │   ├── merge-bindings.ts
    │           │   │   ├── arity.ts
    │           │   │   ├── arity-metadata.ts
    │           │   │   ├── cache-stats.ts
    │           │   │   ├── depends-references.ts ← Python depends tracking
    │           │   │   ├── index-stats.ts         ← thống kê index
    │           │   │   └── simple-hooks.ts
    │           │   ├── typescript.ts          ← TypeScript language entry
    │           │   ├── typescript/
    │           │   │   ├── index.ts
    │           │   │   ├── query.ts
    │           │   │   ├── captures.ts
    │           │   │   ├── interpret.ts
    │           │   │   ├── scope-resolver.ts
    │           │   │   ├── import-target.ts
    │           │   │   ├── import-decomposer.ts
    │           │   │   ├── receiver-binding.ts
    │           │   │   ├── merge-bindings.ts
    │           │   │   ├── arity.ts
    │           │   │   ├── arity-metadata.ts
    │           │   │   ├── cache-stats.ts
    │           │   │   ├── array-callback.ts      ← xử lý array callbacks
    │           │   │   └── simple-hooks.ts
    │           │   └── javascript/            ← JavaScript (dùng lại nhiều từ TS)
    │           │       ├── index.ts
    │           │       ├── query.ts
    │           │       ├── captures.ts
    │           │       ├── interpret.ts
    │           │       ├── scope-resolver.ts
    │           │       ├── import-target.ts
    │           │       ├── merge-bindings.ts
    │           │       ├── arity.ts
    │           │       └── simple-hooks.ts
    │           │
    │           ├── call-extractors/           ← Trích xuất function calls
    │           │   ├── generic.ts             ← generic call extractor
    │           │   └── configs/
    │           │       ├── jvm.ts             ← Java/Kotlin call patterns
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── class-extractors/          ← Trích xuất class definitions
    │           │   ├── generic.ts
    │           │   └── configs/
    │           │       ├── jvm.ts
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── method-extractors/         ← Trích xuất methods
    │           │   ├── generic.ts
    │           │   └── configs/
    │           │       ├── jvm.ts
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── field-extractors/          ← Trích xuất fields/properties
    │           │   ├── generic.ts
    │           │   ├── typescript.ts          ← TS-specific field extraction
    │           │   └── configs/
    │           │       ├── helpers.ts
    │           │       ├── jvm.ts
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── variable-extractors/       ← Trích xuất variables
    │           │   ├── generic.ts
    │           │   └── configs/
    │           │       ├── jvm.ts
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── type-extractors/           ← Trích xuất type annotations
    │           │   ├── types.ts
    │           │   ├── shared.ts
    │           │   ├── jvm.ts
    │           │   ├── python.ts
    │           │   └── typescript.ts
    │           │
    │           ├── import-resolvers/          ← Giải quyết import paths
    │           │   ├── types.ts
    │           │   ├── standard.ts            ← standard resolver
    │           │   ├── resolver-factory.ts    ← factory tạo resolver theo ngôn ngữ
    │           │   ├── utils.ts
    │           │   ├── jvm.ts                 ← Java import resolver
    │           │   ├── python.ts              ← Python import resolver
    │           │   └── configs/
    │           │       ├── jvm.ts
    │           │       ├── python.ts
    │           │       └── typescript-javascript.ts
    │           │
    │           ├── workers/                   ← Worker thread pool cho parsing
    │           │   ├── worker-pool.ts         ← quản lý pool workers
    │           │   ├── parse-worker.ts        ← worker chạy parse trong thread
    │           │   ├── post-result.ts         ← gửi kết quả về main thread
    │           │   ├── result-merge.ts        ← merge kết quả từ nhiều workers
    │           │   ├── clone-safety.ts        ← safe clone objects qua thread boundary
    │           │   └── quarantine.ts          ← cô lập worker bị crash
    │           │
    │           ├── utils/                     ← Utilities cho ingestion
    │           │   ├── ast-helpers.ts         ← helper functions cho AST
    │           │   ├── call-analysis.ts       ← phân tích call expressions
    │           │   ├── callable-labels.ts     ← nhãn cho callable nodes
    │           │   ├── env.ts                 ← biến môi trường
    │           │   ├── event-loop.ts          ← yield event loop
    │           │   ├── graph-sort.ts          ← topological sort cho graph
    │           │   ├── heritage-marker.ts     ← đánh dấu inheritance
    │           │   ├── max-file-size.ts       ← giới hạn kích thước file
    │           │   ├── method-props.ts        ← properties của methods
    │           │   ├── qualified-name.ts      ← tạo qualified names
    │           │   └── template-arguments.ts  ← xử lý generic type arguments
    │           │
    │           ├── binding-accumulator.ts     ← tích lũy bindings qua các passes
    │           ├── call-processor.ts          ← xử lý call expressions
    │           ├── call-routing.ts            ← routing calls đến đúng symbol
    │           ├── call-types.ts              ← types cho calls
    │           ├── class-types.ts             ← types cho classes
    │           ├── cluster-enricher.ts        ← làm giàu thông tin clusters
    │           ├── community-processor.ts     ← xử lý community detection
    │           ├── constants.ts               ← hằng số
    │           ├── emit-references.ts         ← emit reference edges vào graph
    │           ├── entry-point-scoring.ts     ← chấm điểm entry points
    │           ├── export-detection.ts        ← phát hiện exports
    │           ├── field-extractor.ts         ← orchestrate field extraction
    │           ├── field-types.ts             ← types cho fields
    │           ├── filesystem-walker.ts       ← duyệt file system
    │           ├── finalize-orchestrator.ts   ← orchestrate finalization phase
    │           ├── framework-detection.ts     ← phát hiện framework (Spring, Django...)
    │           ├── import-target-adapter.ts   ← adapter cho import targets
    │           ├── language-config.ts         ← cấu hình per-language
    │           ├── language-provider.ts       ← cung cấp language implementations
    │           ├── local-symbol-pruner.ts     ← xóa local symbols không dùng
    │           ├── method-types.ts            ← types cho methods
    │           ├── mro-processor.ts           ← xử lý MRO
    │           ├── parsing-processor.ts       ← orchestrate parsing
    │           ├── process-processor.ts       ← xử lý execution process tracing
    │           ├── resolve-references.ts      ← giải quyết tất cả references
    │           ├── scope-extractor.ts         ← trích xuất scope information
    │           ├── scope-extractor-bridge.ts  ← bridge scope extractor → graph
    │           ├── structure-processor.ts     ← tạo File/Folder graph nodes
    │           ├── tree-sitter-queries.ts     ← tập trung tất cả TS queries
    │           ├── type-env.ts                ← type environment
    │           └── variable-types.ts          ← types cho variables
    │
    └── vendor/                        ← Vendored Tree-sitter grammars
        ├── leiden/                    ← Leiden clustering algorithm
        │   ├── index.cjs
        │   └── utils.cjs
        └── tree-sitter-proto/         ← Grammar cho Protocol Buffers (.proto)
            ├── binding.gyp
            ├── package.json
            ├── bindings/node/
            │   ├── binding.cc
            │   ├── index.d.ts
            │   └── index.js
            ├── prebuilds/             ← prebuilt binaries (6 platforms)
            │   ├── darwin-arm64/tree-sitter-proto.node
            │   ├── darwin-x64/tree-sitter-proto.node
            │   ├── linux-arm64/tree-sitter-proto.node
            │   ├── linux-x64/tree-sitter-proto.node
            │   ├── win32-arm64/tree-sitter-proto.node
            │   └── win32-x64/tree-sitter-proto.node
            └── src/
                ├── parser.c
                ├── node-types.json
                └── tree_sitter/
                    ├── alloc.h
                    ├── array.h
                    └── parser.h
```

---

## Luồng xử lý chính

```
Input: đường dẫn repo
       ↓
run-analyze.ts          ← orchestrator
       ↓
filesystem-walker.ts    ← quét toàn bộ files
       ↓
pipeline.ts             ← khởi tạo 14-phase DAG
       ↓
pipeline-phases/runner.ts  ← chạy theo thứ tự topo
       ↓
┌─────────────────────────────────────────────────┐
│  1. scan              quét file tree             │
│  2. structure         tạo File/Folder nodes      │
│  3. parse             Tree-sitter AST → symbols  │
│  4. cross-file        propagate types qua files  │
│  5. prune             xóa inert local symbols    │
│  6. mro               Method Resolution Order    │
│  7. communities       Leiden clustering          │
│  8. processes         trace execution flows      │
└─────────────────────────────────────────────────┘
       ↓
lbug-adapter.ts         ← bulk import vào LadybugDB
       ↓
fts-indexes.ts          ← tạo BM25 full-text index
       ↓
embedding-pipeline.ts   ← tạo vector embeddings (optional)
       ↓
Output: .codegraph/codegraph.db  ← queryable graph database
```

---

## Data Model

### Node types
| Label | Mô tả |
|-------|-------|
| `File` | Source file |
| `Folder` | Thư mục |
| `Class` | Class definition |
| `Function` | Standalone function |
| `Method` | Method trong class |
| `Interface` | Interface/Protocol/Trait |
| `Variable` | Variable declaration |
| `Community` | Functional cluster (Leiden) |
| `Process` | Execution flow traced từ entry point |

### Relationship types
| Type | Mô tả |
|------|-------|
| `CONTAINS` | File/Folder chứa symbol |
| `DEFINES` | File định nghĩa symbol |
| `IMPORTS` | File import file/symbol khác |
| `CALLS` | Function/Method gọi function/method khác |
| `EXTENDS` | Class kế thừa class khác |
| `IMPLEMENTS` | Class implement interface |
| `ACCESSES` | Symbol access field của class khác |
| `METHOD_OVERRIDES` | Method override method cha |
| `MEMBER_OF` | Symbol thuộc về Community |
| `STEP_IN_PROCESS` | Symbol là một bước trong Process |

---

## Ngôn ngữ được hỗ trợ

| Ngôn ngữ | Parser | Import | Calls | Classes | Types |
|----------|--------|--------|-------|---------|-------|
| Java | Tree-sitter | ✅ | ✅ | ✅ | ✅ |
| Python | Tree-sitter | ✅ | ✅ | ✅ | ✅ |
| TypeScript | Tree-sitter | ✅ | ✅ | ✅ | ✅ |
| JavaScript | Tree-sitter | ✅ | ✅ | ✅ | partial |
| Protocol Buffers | Tree-sitter (vendored) | ✅ | — | ✅ | ✅ |
