import { translations, type Locale } from '../i18n';
import { analyzeComplexity, maxComplexity } from './complexityAnalyzer';
import { MemoryTracker } from './memoryModel';
import type {
  AnalysisResult,
  CFGEdge,
  CFGNode,
  ComplexityClass,
  ExecutionStep,
  GraphNodeKind,
  ResolvedLanguage,
  VariableSnapshot,
} from './types';

const MAX_STEPS = 300;

interface IRNode {
  kind: 'statement' | 'if' | 'elif' | 'else' | 'for' | 'while' | 'return' | 'break' | 'print' | 'function';
  line: number;
  text: string;
  condition?: string;
  body?: IRNode[];
  elseBody?: IRNode[];
  cfgId?: string;
}

function formatVal(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (val === null) return 'null';
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(formatVal).join(', ')}]`;
  return String(val);
}

function getType(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return `array[${val.length}]`;
  return typeof val;
}

function preprocessExpr(expr: string): string {
  return expr
    .trim()
    .replace(/;$/, '')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null')
    .replace(/\band\b/g, '&&')
    .replace(/\bor\b/g, '||')
    .replace(/\bnot\s+/g, '!')
    // Python integer division: a // b -> Math.floor((a) / (b))
    .replace(/([^/]+)\/\/\s*([^/]+)/g, 'Math.floor(($1) / ($2))')
    // C++ array literal {1, 2, 3} -> [1, 2, 3]
    .replace(/^\{\s*([\d\s,.'"-]+)\s*\}$/, '[$1]');
}

function evalSafeExpr(rawExpr: string, env: Map<string, unknown>): unknown {
  const expr = preprocessExpr(rawExpr);
  if (!expr) return undefined;
  try {
    const keys = Array.from(env.keys());
    const values = keys.map((k) => env.get(k));
    // Provide helper len() for Python/Go
    const fn = new Function(
      ...keys,
      'len',
      `"use strict"; return (${expr});`
    );
    const lenHelper = (x: unknown) =>
      Array.isArray(x) || typeof x === 'string' ? x.length : 0;
    return fn(...values, lenHelper);
  } catch {
    return undefined;
  }
}

function isSkippableLine(trimmed: string): boolean {
  if (!trimmed) return true;
  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('using ') ||
    trimmed.startsWith('package ') ||
    trimmed.startsWith('import ') ||
    trimmed === '{' ||
    trimmed === '}' ||
    trimmed === '};' ||
    trimmed === '<?php' ||
    trimmed === '?>'
  ) {
    return true;
  }
  return false;
}

function parseLinesToIR(code: string, isPython: boolean): IRNode[] {
  const rawLines = code.split('\n');
  const lines = rawLines
    .map((raw, idx) => ({
      raw,
      trimmed: raw.trim(),
      indent: raw.search(/\S/),
      line: idx + 1,
    }))
    .filter((l) => !isSkippableLine(l.trimmed));

  // Unwrap `int main() { ... }` or `func main() { ... }` or `fn main() { ... }`
  const filtered = lines.filter(
    (l) =>
      !/^(int|void|func|fn|public\s+static\s+void)\s+main\s*\(/.test(l.trimmed) &&
      !/^public\s+class\s+\w+/.test(l.trimmed)
  );

  let pos = 0;

  const parseBlock = (minIndent: number): IRNode[] => {
    const result: IRNode[] = [];

    while (pos < filtered.length) {
      const cur = filtered[pos];
      if (cur.indent < minIndent) break;

      const t = cur.trimmed;
      const cleanT = t.replace(/\{$/, '').replace(/:$/, '').trim();

      // Else / Elif handled by parent `if`
      if (/^(else|elif|\}\s*else)\b/.test(t)) {
        break;
      }

      pos++;

      // Function declaration (Python def, Go func, Rust fn, C++/Java typed fn)
      if (
        /^(def|func|fn)\s+\w+\s*\(/.test(cleanT) ||
        /^(?:public|private|protected)?\s*(?:static\s+)?(?:int|void|double|float|bool|string|String|auto|long)\s+\w+\s*\(/.test(
          cleanT
        )
      ) {
        const body = parseBlock(cur.indent + 1);
        result.push({
          kind: 'function',
          line: cur.line,
          text: cleanT,
          body,
        });
        continue;
      }

      // For loop
      if (/^for\b/.test(cleanT)) {
        const body = isPython
          ? parseBlock(cur.indent + 1)
          : parseBlock(cur.indent + 1);
        result.push({
          kind: 'for',
          line: cur.line,
          text: cleanT,
          condition: cleanT,
          body,
        });
        continue;
      }

      // While loop
      if (/^while\b/.test(cleanT)) {
        const cond = cleanT.replace(/^while\s*/, '').replace(/^\((.*)\)$/, '$1').trim();
        const body = parseBlock(cur.indent + 1);
        result.push({
          kind: 'while',
          line: cur.line,
          text: cleanT,
          condition: cond,
          body,
        });
        continue;
      }

      // If statement
      if (/^if\b/.test(cleanT)) {
        const cond = cleanT.replace(/^if\s*/, '').replace(/^\((.*)\)$/, '$1').trim();
        const body = parseBlock(cur.indent + 1);
        let elseBody: IRNode[] | undefined;

        if (pos < filtered.length && filtered[pos].indent === cur.indent) {
          const nextT = filtered[pos].trimmed;
          if (/^elif\b/.test(nextT) || /^(\}\s*)?else\s+if\b/.test(nextT)) {
            // Convert elif/else if into nested if inside elseBody
            filtered[pos] = {
              ...filtered[pos],
              trimmed: nextT.replace(/^(\}\s*)?else\s+if\b/, 'if').replace(/^elif\b/, 'if'),
            };
            elseBody = parseBlock(cur.indent);
          } else if (/^(\}\s*)?else\b/.test(nextT)) {
            pos++;
            elseBody = parseBlock(cur.indent + 1);
          }
        }

        result.push({
          kind: 'if',
          line: cur.line,
          text: cleanT,
          condition: cond,
          body,
          elseBody,
        });
        continue;
      }

      if (/^break\b/.test(cleanT)) {
        result.push({ kind: 'break', line: cur.line, text: 'break' });
        continue;
      }

      if (/^return\b/.test(cleanT)) {
        result.push({ kind: 'return', line: cur.line, text: cleanT.replace(/;$/, '') });
        continue;
      }

      if (/^(print|print_r|echo\s|fmt\.Print|cout|System\.out\.print|println!)/.test(cleanT)) {
        result.push({ kind: 'print', line: cur.line, text: cleanT.replace(/;$/, '') });
        continue;
      }

      result.push({
        kind: 'statement',
        line: cur.line,
        text: cleanT.replace(/;$/, ''),
      });
    }

    return result;
  };

  return parseBlock(0);
}

export function analyzeUniversal(
  code: string,
  language: ResolvedLanguage,
  locale: Locale = 'ru'
): AnalysisResult {
  const t = translations[locale];
  const complexity = analyzeComplexity(code, locale);
  const hotspotByLine = new Map<number, ComplexityClass>();
  for (const h of complexity.hotspots) {
    hotspotByLine.set(h.line, h.complexity);
  }

  const isPython = language === 'python';
  const ir = parseLinesToIR(code, isPython);

  const nodes: CFGNode[] = [];
  const edges: CFGEdge[] = [];
  const fnNameToId = new Map<string, string>();
  const calledFnIds = new Set<string>();
  let nodeCounter = 0;
  let edgeCounter = 0;

  const addNode = (
    kind: GraphNodeKind,
    label: string,
    snippet: string,
    line: number,
    loopDepth = 0,
    ownerFunctionId?: string
  ): string => {
    const id = `n${++nodeCounter}`;
    let comp: ComplexityClass = hotspotByLine.get(line) ?? 'O(1)';
    if (comp === 'O(1)') {
      if (loopDepth === 1) comp = 'O(n)';
      else if (loopDepth === 2) comp = 'O(n²)';
      else if (loopDepth >= 3) comp = 'O(n³)';
    }
    nodes.push({
      id,
      kind,
      label: label.length > 44 ? label.slice(0, 41) + '...' : label,
      code: snippet,
      line,
      complexity: comp,
      executionCount: 0,
      functionId: ownerFunctionId,
    });
    return id;
  };

  const addEdge = (
    source: string,
    target: string,
    label?: string,
    kind: CFGEdge['kind'] = 'normal'
  ) => {
    if (!source || !target) return;
    if (edges.some((e) => e.source === source && e.target === target && e.label === label)) return;
    edges.push({ id: `e${++edgeCounter}`, source, target, label, kind });
  };

  const startId = addNode('start', 'Start', t.engineProgramStart, 1);

  const buildCFG = (
    stmts: IRNode[],
    prevIds: string[],
    loopDepth: number,
    prevLabel?: string,
    prevKind: CFGEdge['kind'] = 'normal',
    ownerFunctionId?: string
  ): string[] => {
    let currentPrev = prevIds;
    let pendingLabel = prevLabel;
    let pendingKind = prevKind;

    for (const stmt of stmts) {
      if (stmt.kind === 'function') {
        const fnId = addNode('function', stmt.text, stmt.text, stmt.line, loopDepth, ownerFunctionId);
        stmt.cfgId = fnId;
        const nameMatch = stmt.text.match(/\b(\w+)\s*\(/);
        if (nameMatch?.[1]) fnNameToId.set(nameMatch[1], fnId);
        buildCFG(stmt.body || [], [fnId], loopDepth, undefined, 'normal', fnId);
        const fnNode = nodes.find((n) => n.id === fnId);
        if (fnNode) {
          const children = nodes.filter((n) => n.functionId === fnId);
          fnNode.childCount = children.length;
          let fnComp: ComplexityClass = fnNode.complexity;
          for (const child of children) {
            fnComp = maxComplexity(fnComp, child.complexity);
          }
          fnNode.complexity = fnComp;
        }
        continue;
      }

      if (stmt.kind === 'if') {
        const cid = addNode('condition', stmt.text, stmt.text, stmt.line, loopDepth, ownerFunctionId);
        stmt.cfgId = cid;
        for (const p of currentPrev) addEdge(p, cid, pendingLabel, pendingKind);
        pendingLabel = undefined;
        pendingKind = 'normal';

        const trueExits = buildCFG(stmt.body || [], [cid], loopDepth, 'true', 'true', ownerFunctionId);
        const falseExits = stmt.elseBody
          ? buildCFG(stmt.elseBody, [cid], loopDepth, 'false', 'false', ownerFunctionId)
          : [cid];
        currentPrev = [...trueExits, ...falseExits];
        continue;
      }

      if (stmt.kind === 'for' || stmt.kind === 'while') {
        const lid = addNode('loop', stmt.text, stmt.text, stmt.line, loopDepth + 1, ownerFunctionId);
        stmt.cfgId = lid;
        for (const p of currentPrev) addEdge(p, lid, pendingLabel, pendingKind);
        pendingLabel = undefined;
        pendingKind = 'normal';

        const bodyExits = buildCFG(stmt.body || [], [lid], loopDepth + 1, 'loop', 'true', ownerFunctionId);
        for (const ex of bodyExits) {
          addEdge(ex, lid, 'next', 'loop-back');
        }
        currentPrev = [lid];
        pendingLabel = 'exit';
        pendingKind = 'false';
        continue;
      }

      const kind: GraphNodeKind =
        stmt.kind === 'return' ? 'return' : stmt.kind === 'print' ? 'call' : 'statement';
      const sid = addNode(kind, stmt.text, stmt.text, stmt.line, loopDepth, ownerFunctionId);
      stmt.cfgId = sid;
      for (const p of currentPrev) addEdge(p, sid, pendingLabel, pendingKind);
      pendingLabel = undefined;
      pendingKind = 'normal';
      currentPrev = stmt.kind === 'return' ? [] : [sid];
    }

    return currentPrev;
  };

  const finalExits = buildCFG(ir, [startId], 0);
  const lastLine = code.split('\n').length;
  const endId = addNode('end', 'End', t.engineProgramEnd, lastLine);
  for (const ex of finalExits) addEdge(ex, endId);

  // Embed functions into the graph by linking call sites to their function nodes
  for (const node of nodes) {
    if (node.kind === 'function' || node.kind === 'start' || node.kind === 'end') continue;
    for (const [fnName, fnId] of fnNameToId.entries()) {
      if (node.functionId === fnId) continue;
      const callRe = new RegExp(`\\b${fnName}\\s*\\(`);
      if (callRe.test(node.code)) {
        addEdge(node.id, fnId, 'call', 'call');
        calledFnIds.add(fnId);
      }
    }
  }
  for (const fnId of fnNameToId.values()) {
    if (!calledFnIds.has(fnId)) {
      addEdge(startId, fnId, 'fn', 'call');
    }
  }

  // --- Universal Step Simulator ---
  const env = new Map<string, unknown>();
  const steps: ExecutionStep[] = [];
  const consoleOutput: string[] = [];
  let prevVars = new Map<string, string>();
  const memoryTracker = new MemoryTracker(language);

  class BreakSignal {}
  class ReturnSignal {}

  let prevArrays = new Map<string, string[]>();
  let cowSeparatedVar: string | null = null;

  const snapshot = (): VariableSnapshot[] => {
    const snaps: VariableSnapshot[] = [];
    const nextPrev = new Map<string, string>();
    const nextPrevArrays = new Map<string, string[]>();
    for (const [name, val] of env.entries()) {
      const formatted = formatVal(val);
      const old = prevVars.get(name);
      const isNew = old === undefined;
      const changed = !isNew && old !== formatted;
      let arrayItems: string[] | undefined;
      let previousArrayItems: string[] | undefined;
      if (Array.isArray(val)) {
        arrayItems = val.slice(0, 32).map((item) => formatVal(item));
        previousArrayItems = prevArrays.get(name);
        nextPrevArrays.set(name, arrayItems);
      }
      snaps.push({
        name,
        value: formatted,
        type: getType(val),
        changed,
        previousValue: changed ? old : undefined,
        isNew,
        arrayItems,
        previousArrayItems,
        cowSeparated: cowSeparatedVar === name ? true : undefined,
      });
      nextPrev.set(name, formatted);
    }
    cowSeparatedVar = null;
    prevVars = nextPrev;
    prevArrays = nextPrevArrays;
    return snaps;
  };

  const record = (nodeId: string, line: number, description: string) => {
    if (steps.length >= MAX_STEPS) return;
    const n = nodes.find((x) => x.id === nodeId);
    if (n) n.executionCount += 1;
    const variables = snapshot();
    const memory = memoryTracker.measureScope(env.entries(), variables);
    steps.push({
      stepIndex: steps.length,
      nodeId,
      line,
      description,
      variables,
      consoleOutput: [...consoleOutput],
      complexityAtStep: n?.complexity ?? 'O(1)',
      memory,
    });
  };

  const execStatementText = (text: string) => {
    // Handle C++/Java/Go/Rust/Python/PHP declarations & assignments
    // e.g. `int nums[5] = {3, 9, 2, 11, 6}`, `int sum = 0`, `n := 5`, `let mut x = 1`, `$a = [1, 2]`
    const assignMatch = text.match(
      /^(?:(?:let|const|var|mut|int|long|double|float|bool|string|String|auto)\s+)*(\$?[a-zA-Z_]\w*)(?:\[\d*\])?\s*(:?=|\+=|-=|\*=|\/=)\s*(.+)$/
    );
    if (assignMatch) {
      const [, name, op, rhs] = assignMatch;
      const val = evalSafeExpr(rhs, env);
      if (val !== undefined) {
        const cur = env.get(name) as number;
        if (op === '+=') env.set(name, (cur ?? 0) + (val as number));
        else if (op === '-=') env.set(name, (cur ?? 0) - (val as number));
        else if (op === '*=') env.set(name, (cur ?? 0) * (val as number));
        else if (op === '/=') env.set(name, (cur ?? 0) / (val as number));
        else env.set(name, val);
      }
      return;
    }

    // Handle array index assignment: arr[i] = val or $b[1] = 99 (with PHP Copy-on-Write!)
    const arrAssign = text.match(/^(\$?[a-zA-Z_]\w*)\[(.+?)\]\s*=\s*(.+)$/);
    if (arrAssign) {
      const [, arrName, idxExpr, rhs] = arrAssign;
      const arr = env.get(arrName);
      const idx = evalSafeExpr(idxExpr, env) as number;
      const val = evalSafeExpr(rhs, env);
      if (Array.isArray(arr) && typeof idx === 'number') {
        if (language === 'php') {
          let refCount = 0;
          for (const v of env.values()) {
            if (v === arr) refCount++;
          }
          if (refCount > 1) {
            // PHP Copy-on-Write separation: clone array before mutating
            const cloned = [...arr];
            cloned[idx] = val;
            env.set(arrName, cloned);
            cowSeparatedVar = arrName;
            return;
          }
        }
        arr[idx] = val;
      }
      return;
    }

    // Handle i++ / i--
    const incMatch = text.match(/^(\$?[a-zA-Z_]\w*)(\+\+|--)$/);
    if (incMatch) {
      const [, name, op] = incMatch;
      const cur = Number(env.get(name) ?? 0);
      env.set(name, op === '++' ? cur + 1 : cur - 1);
    }
  };

  const execPrint = (text: string) => {
    if (text.startsWith('echo ')) {
      const parts = text
        .replace(/^echo\s+/, '')
        .split(',')
        .map((p) => {
          const v = evalSafeExpr(p.trim(), env);
          return v !== undefined ? (typeof v === 'string' ? v : formatVal(v)) : p.trim();
        });
      consoleOutput.push(parts.join(' '));
      return;
    }
    if (text.startsWith('cout')) {
      const parts = text
        .replace(/^cout\s*<<\s*/, '')
        .split('<<')
        .map((p) => p.trim())
        .filter((p) => p && p !== 'endl' && p !== 'std::endl')
        .map((p) => {
          const v = evalSafeExpr(p, env);
          return v !== undefined ? (typeof v === 'string' ? v : formatVal(v)) : p;
        });
      consoleOutput.push(parts.join(' '));
      return;
    }
    const callArgs = text.match(/\((.*)\)/);
    if (callArgs) {
      const args = callArgs[1].split(',').map((a) => {
        const v = evalSafeExpr(a.trim(), env);
        return v !== undefined ? (typeof v === 'string' ? v : formatVal(v)) : a.trim();
      });
      consoleOutput.push(args.join(' '));
    }
  };

  const execIR = (stmts: IRNode[]) => {
    for (const stmt of stmts) {
      if (steps.length >= MAX_STEPS) break;
      const nid = stmt.cfgId ?? startId;

      if (stmt.kind === 'break') {
        record(nid, stmt.line, t.engineBreakLoop);
        throw new BreakSignal();
      }

      if (stmt.kind === 'return') {
        record(nid, stmt.line, stmt.text);
        throw new ReturnSignal();
      }

      if (stmt.kind === 'print') {
        execPrint(stmt.text);
        record(nid, stmt.line, stmt.text);
        continue;
      }

      if (stmt.kind === 'statement') {
        execStatementText(stmt.text);
        record(nid, stmt.line, stmt.text);
        continue;
      }

      if (stmt.kind === 'if') {
        const cond = Boolean(evalSafeExpr(stmt.condition || '', env));
        record(nid, stmt.line, `if (${stmt.condition}) → ${cond ? 'true' : 'false'}`);
        if (cond) {
          execIR(stmt.body || []);
        } else if (stmt.elseBody) {
          execIR(stmt.elseBody);
        }
        continue;
      }

      if (stmt.kind === 'while') {
        while (steps.length < MAX_STEPS) {
          const cond = Boolean(evalSafeExpr(stmt.condition || '', env));
          record(nid, stmt.line, `while (${stmt.condition}) → ${cond}`);
          if (!cond) break;
          try {
            execIR(stmt.body || []);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        continue;
      }

      if (stmt.kind === 'for') {
        // Python: for i in range(...)
        const pyRange = stmt.text.match(/^for\s+(\w+)\s+in\s+range\((.+)\)$/);
        if (pyRange) {
          const [, varName, rangeArgs] = pyRange;
          const parts = rangeArgs.split(',').map((a) => Number(evalSafeExpr(a, env) ?? 0));
          const start = parts.length >= 2 ? parts[0] : 0;
          const end = parts.length >= 2 ? parts[1] : parts[0];
          const step = parts.length >= 3 ? parts[2] : 1;
          for (let v = start; step > 0 ? v < end : v > end; v += step) {
            if (steps.length >= MAX_STEPS) break;
            env.set(varName, v);
            record(nid, stmt.line, `for ${varName} = ${v}`);
            try {
              execIR(stmt.body || []);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              throw sig;
            }
          }
          continue;
        }

        // C-style / Go-style: for (int i = 0; i < 5; i++) or for i := 1; i <= n; i++
        const cFor = stmt.text.match(/^for\s*\(?([^;]+);([^;]+);([^)]+)\)?$/);
        if (cFor) {
          const [, initPart, condPart, updatePart] = cFor;
          execStatementText(initPart.trim());
          while (steps.length < MAX_STEPS) {
            const cond = Boolean(evalSafeExpr(condPart.trim(), env));
            record(nid, stmt.line, t.engineLoopCheck(condPart.trim(), cond));
            if (!cond) break;
            try {
              execIR(stmt.body || []);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              throw sig;
            }
            execStatementText(updatePart.trim());
          }
          continue;
        }

        // Fallback single pass
        record(nid, stmt.line, stmt.text);
        execIR(stmt.body || []);
      }
    }
  };

  record(startId, 1, t.engineExecutionStart);
  try {
    execIR(ir);
  } catch (sig) {
    if (!(sig instanceof ReturnSignal)) {
      // gracefully stop
    }
  }
  record(endId, lastLine, t.engineExecutionEnd);

  return {
    language,
    nodes,
    edges,
    steps,
    complexity,
    mode: 'universal-sim',
  };
}
