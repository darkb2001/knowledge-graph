#!/usr/bin/env node
/**
 * CodeGraph Cursor postToolUse Hook
 *
 * Receives a JSON event on stdin describing a finished tool call, derives a
 * search pattern (Grep query, Read file basename, or rg/grep arg from Shell),
 * runs `codegraph augment <pattern>`, and emits the enriched context back as
 * `{ additional_context: "..." }` so the agent sees it alongside the tool result.
 *
 * HOW TO INSTALL (Cursor):
 *   Create/edit ~/.cursor/hooks.json:
 *   {
 *     "version": 1,
 *     "hooks": {
 *       "postToolUse": [{
 *         "matcher": "Shell|Read|Grep",
 *         "command": "node /absolute/path/to/codegraph-hook.cjs",
 *         "timeout": 10
 *       }]
 *     }
 *   }
 *
 * HOW IT WORKS:
 *   Cursor fires this after Shell/Read/Grep tools complete (postToolUse).
 *   The hook queries the graph DB for the pattern, returning context the AI
 *   sees alongside the tool result in the same turn.
 *
 * ADAPT THIS:
 *   Replace `codegraph augment` with your own graph query CLI subcommand.
 *
 * Reference: https://cursor.com/docs/agent/hooks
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
      encoding: 'utf-8', timeout: 2000, cwd,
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
  if (canonicalRoot && canonicalRoot !== cwd) return walkForCodeGraphDir(canonicalRoot);
  return null;
}

function parseRgGrepPattern(cmd) {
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

function pickLongestStringValue(obj) {
  let best = null;
  if (!obj || typeof obj !== 'object') return null;
  for (const v of Object.values(obj)) {
    if (typeof v === 'string' && v.length >= 3 && (!best || v.length > best.length)) best = v;
  }
  return best;
}

function extractPattern(toolName, toolInput) {
  const t = (toolName || '').toLowerCase();

  if (t === 'grep') {
    const aliases = [toolInput.query, toolInput.pattern, toolInput.regex, toolInput.q, toolInput.search];
    for (const a of aliases) {
      if (typeof a === 'string' && a.length >= 3) return a;
    }
    return pickLongestStringValue(toolInput);
  }

  if (t === 'read') {
    const filePath = toolInput.target_file || toolInput.file_path || toolInput.filePath || toolInput.path || toolInput.file || '';
    if (!filePath) return null;
    const base = path.basename(String(filePath), path.extname(String(filePath)));
    const cleaned = base.replace(/[^a-zA-Z0-9_]/g, '');
    return cleaned.length >= 3 ? cleaned : null;
  }

  if (t === 'shell') {
    const cmd = toolInput.command || '';
    if (!/\brg\b|\bgrep\b/.test(cmd)) return null;
    return parseRgGrepPattern(cmd);
  }

  return null;
}

function resolveCliPath() {
  const fromEnv = process.env.CODEGRAPH_HOOK_CLI_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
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

function main() {
  try {
    const input = readInput();
    const cwd = input.cwd || process.cwd();
    if (!path.isAbsolute(cwd)) return;
    const codeGraphDir = findCodeGraphDir(cwd);
    if (!codeGraphDir) return;

    const toolName = input.tool_name || '';
    const toolInput = input.tool_input || {};

    const pattern = extractPattern(toolName, toolInput);
    if (!pattern || pattern.length < 3) return;

    const release = acquireHookSlot(codeGraphDir);
    if (!release) return;

    let result = '';
    try {
      const cliPath = resolveCliPath();
      // ADAPT: Replace 'augment' with your graph query subcommand.
      const child = runCodeGraphCli(cliPath, ['augment', '--', pattern], cwd, 7000);
      if (!child.error && child.status === 0) {
        result = (child.stderr || '').trim();
      }
    } catch {
      /* graceful failure */
    } finally {
      release();
    }

    if (result) {
      console.log(JSON.stringify({ additional_context: result }));
    }
  } catch (err) {
    if (process.env.CODEGRAPH_DEBUG) {
      console.error('CodeGraph Cursor hook error:', (err.message || '').slice(0, 200));
    }
  }
}

main();
