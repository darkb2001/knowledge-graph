#!/usr/bin/env node
/**
 * CodeGraph Claude Code Hook
 *
 * PreToolUse  — intercepts Grep/Glob/Bash searches and augments
 *               with graph context from the CodeGraph index.
 * PostToolUse — detects stale index after git mutations and notifies
 *               the agent to reindex.
 *
 * HOW TO INSTALL (Claude Code):
 *   Add to ~/.claude/settings.json under "hooks":
 *   {
 *     "hooks": {
 *       "PreToolUse": [{"matcher": "Grep|Glob|Bash", "hooks": [{"type": "command", "command": "node /abs/path/to/codegraph-hook.cjs"}]}],
 *       "PostToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "node /abs/path/to/codegraph-hook.cjs"}]}]
 *     }
 *   }
 *
 * HOW IT WORKS:
 *   1. AI runs Grep/rg/bash search
 *   2. This hook fires BEFORE the search completes (PreToolUse)
 *   3. Hook extracts the search pattern
 *   4. Runs: codegraph augment <pattern>  (queries the graph DB)
 *   5. Returns additionalContext — AI sees graph data alongside search results
 *   6. AI now has BOTH grep results AND architectural graph context in one shot
 *
 * ADAPT THIS:
 *   Replace `codegraph augment` calls with your own graph query CLI command.
 *   The .codegraph/ directory is where your tool stores its index.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { acquireHookSlot } = require('./hook-lock.cjs');

function readInput() {
  try {
    const data = fs.readFileSync(0, 'utf-8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

/**
 * Walk up from startDir looking for a .codegraph/ folder (the index directory).
 * Returns the path to .codegraph/ or null if not found within 5 levels.
 */
function walkForCodeGraphDir(startDir) {
  let dir = startDir;
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, '.codegraph');
    if (fs.existsSync(candidate) && fs.existsSync(path.join(candidate, 'codegraph.json'))) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function findCanonicalRepoRoot(cwd) {
  try {
    const result = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      encoding: 'utf-8',
      timeout: 2000,
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    if (result.error || result.status !== 0) return null;
    const commonDir = (result.stdout || '').trim();
    if (!commonDir || !path.isAbsolute(commonDir)) return null;
    return path.dirname(commonDir);
  } catch {
    return null;
  }
}

function findCodeGraphDir(startDir) {
  const cwd = startDir || process.cwd();
  const fromCwd = walkForCodeGraphDir(cwd);
  if (fromCwd) return fromCwd;
  const canonicalRoot = findCanonicalRepoRoot(cwd);
  if (canonicalRoot && canonicalRoot !== cwd) {
    return walkForCodeGraphDir(canonicalRoot);
  }
  return null;
}

/**
 * Extract the search pattern from the tool input so we know what to augment.
 */
function extractPattern(toolName, toolInput) {
  if (toolName === 'Grep') {
    return toolInput.pattern || null;
  }

  if (toolName === 'Glob') {
    const raw = toolInput.pattern || '';
    const match = raw.match(/[*\/]([a-zA-Z][a-zA-Z0-9_-]{2,})/);
    return match ? match[1] : null;
  }

  if (toolName === 'Bash') {
    const cmd = toolInput.command || '';
    if (!/\brg\b|\bgrep\b/.test(cmd)) return null;

    const tokens = cmd.split(/\s+/);
    let foundCmd = false;
    let skipNext = false;
    const flagsWithValues = new Set(['-e', '-f', '-m', '-A', '-B', '-C', '-g', '--glob', '-t', '--type', '--include', '--exclude']);

    for (const token of tokens) {
      if (skipNext) { skipNext = false; continue; }
      if (!foundCmd) {
        if (/\brg$|\bgrep$/.test(token)) foundCmd = true;
        continue;
      }
      if (token.startsWith('-')) {
        if (flagsWithValues.has(token)) skipNext = true;
        continue;
      }
      const cleaned = token.replace(/['"]/g, '');
      return cleaned.length >= 3 ? cleaned : null;
    }
    return null;
  }

  return null;
}

/**
 * Read the index metadata to get last indexed commit.
 */
function readIndexMeta(codeGraphDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(codeGraphDir, 'codegraph.json'), 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * Resolve the codegraph CLI path.
 */
function resolveCliPath() {
  const fromEnv = process.env.CODEGRAPH_HOOK_CLI_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  // Try local dist path (when running inside the source repo)
  const local = path.resolve(__dirname, '..', '..', '..', 'codegraph', 'dist', 'cli', 'index.js');
  if (fs.existsSync(local)) return local;

  try {
    return require.resolve('codegraph/dist/cli/index.js');
  } catch {
    return '';
  }
}

function runCodeGraphCli(cliPath, args, cwd, timeout) {
  const isWin = process.platform === 'win32';
  if (cliPath) {
    return spawnSync(process.execPath, [cliPath, ...args], {
      encoding: 'utf-8', timeout, cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
  }
  return spawnSync(isWin ? 'npx.cmd' : 'npx', ['-y', 'codegraph', ...args], {
    encoding: 'utf-8', timeout: timeout + 5000, cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
}

function sendHookResponse(hookEventName, message) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName, additionalContext: message },
  }));
}

/**
 * PreToolUse — augment every Grep/Glob/Bash search with graph context.
 * The AI sees this context appended to the search result automatically.
 */
function handlePreToolUse(input) {
  const cwd = input.cwd || process.cwd();
  if (!path.isAbsolute(cwd)) return;
  const codeGraphDir = findCodeGraphDir(cwd);
  if (!codeGraphDir) return;

  const toolName = input.tool_name || '';
  const toolInput = input.tool_input || {};

  if (toolName !== 'Grep' && toolName !== 'Glob' && toolName !== 'Bash') return;

  const pattern = extractPattern(toolName, toolInput);
  if (!pattern || pattern.length < 3) return;

  const release = acquireHookSlot(codeGraphDir);
  if (!release) return;

  let result = '';
  try {
    const cliPath = resolveCliPath();
    // ADAPT: Replace 'augment' with your own graph query subcommand.
    // The augment command should: query the graph for `pattern`, return
    // relevant context (callers, callees, clusters, processes) as text.
    const child = runCodeGraphCli(cliPath, ['augment', '--', pattern], cwd, 7000);
    if (!child.error && child.status === 0) {
      const output = (child.stderr || '').trim();
      const marker = output.indexOf('[CodeGraph]');
      result = marker === -1 ? '' : output.slice(marker).trim();
    }
  } catch {
    /* graceful failure */
  } finally {
    release();
  }

  if (result) {
    sendHookResponse('PreToolUse', result);
  }
}

/**
 * PostToolUse — detect stale index after git mutations.
 * After git commit/merge/rebase/pull, compare HEAD vs last indexed commit.
 * If they differ, notify agent to reindex.
 */
function handlePostToolUse(input) {
  const toolName = input.tool_name || '';
  if (toolName !== 'Bash') return;

  const command = (input.tool_input || {}).command || '';
  if (!/\bgit\s+(commit|merge|rebase|cherry-pick|pull)(\s|$)/.test(command)) return;

  const toolOutput = input.tool_output || {};
  if (toolOutput.exit_code !== undefined && toolOutput.exit_code !== 0) return;

  const cwd = input.cwd || process.cwd();
  if (!path.isAbsolute(cwd)) return;
  const codeGraphDir = findCodeGraphDir(cwd);
  if (!codeGraphDir) return;

  let currentHead = '';
  try {
    const headResult = spawnSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf-8', timeout: 3000, cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    currentHead = (headResult.stdout || '').trim();
  } catch {
    return;
  }

  if (!currentHead) return;

  const meta = readIndexMeta(codeGraphDir);
  const lastCommit = meta ? (meta.lastCommit || '') : '';

  if (currentHead && currentHead === lastCommit) return;

  sendHookResponse(
    'PostToolUse',
    `CodeGraph index is stale (last indexed: ${lastCommit ? lastCommit.slice(0, 7) : 'never'}). ` +
    `Run \`node .codegraph/run.cjs analyze\` to update the knowledge graph.`,
  );
}

const handlers = {
  PreToolUse: handlePreToolUse,
  PostToolUse: handlePostToolUse,
};

function main() {
  try {
    const input = readInput();
    const handler = handlers[input.hook_event_name || ''];
    if (handler) handler(input);
  } catch (err) {
    if (process.env.CODEGRAPH_DEBUG) {
      console.error('CodeGraph hook error:', (err.message || '').slice(0, 200));
    }
  }
}

main();
