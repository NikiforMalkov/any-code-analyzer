import * as acorn from 'acorn';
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
  ScopeFrameSnapshot,
  VariableSnapshot,
} from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ASTNode = any;

interface ClosureValue {
  __isClosure: true;
  name: string;
  params: ASTNode[];
  body: ASTNode;
  capturedScopes: Map<string, unknown>[];
  capturedLabels: string[];
}

function isClosureValue(val: unknown): val is ClosureValue {
  return typeof val === 'object' && val !== null && (val as ClosureValue).__isClosure === true;
}

const MAX_STEPS = 400;

function formatValue(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (val === null) return 'null';
  if (isClosureValue(val)) return `ƒ ${val.name || 'anonymous'}()`;
  if (typeof val === 'string') return JSON.stringify(val);
  if (typeof val === 'function') return '[Function]';
  if (Array.isArray(val)) {
    const items = val.slice(0, 12).map((v) => formatValue(v));
    if (val.length > 12) items.push(`…(+${val.length - 12})`);
    return `[${items.join(', ')}]`;
  }
  if (typeof val === 'object') {
    try {
      const s = JSON.stringify(val);
      return s.length > 60 ? s.slice(0, 57) + '...' : s;
    } catch {
      return '{...}';
    }
  }
  return String(val);
}

function getValueType(val: unknown): string {
  if (val === null) return 'null';
  if (isClosureValue(val)) return 'closure';
  if (Array.isArray(val)) return `array[${val.length}]`;
  return typeof val;
}

function stripSimpleTypeScript(code: string): string {
  return code
    .replace(/:\s*(number|string|boolean|any|void|unknown)(\[\])?(?=\s*[,)=;{])/g, '')
    .replace(/\binterface\s+\w+\s*\{[^}]*\}/g, '')
    .replace(/\btype\s+\w+\s*=\s*[^;]+;/g, '');
}

export function analyzeJavaScript(
  rawCode: string,
  language: ResolvedLanguage,
  locale: Locale = 'ru'
): AnalysisResult {
  const t = translations[locale];
  const code = language === 'typescript' ? stripSimpleTypeScript(rawCode) : rawCode;
  const complexity = analyzeComplexity(rawCode, locale);
  const hotspotByLine = new Map<number, ComplexityClass>();
  for (const h of complexity.hotspots) {
    hotspotByLine.set(h.line, h.complexity);
  }

  let ast: ASTNode;
  try {
    ast = acorn.parse(code, {
      ecmaVersion: 2022,
      locations: true,
      sourceType: 'script',
    });
  } catch (err) {
    return {
      language,
      nodes: [],
      edges: [],
      steps: [],
      complexity,
      mode: 'real-js',
      error: err instanceof Error ? err.message : 'Syntax error',
    };
  }

  const nodes: CFGNode[] = [];
  const edges: CFGEdge[] = [];
  const nodeMap = new Map<ASTNode, string>();
  const lineToNodeId = new Map<number, string>();
  const fnNameToId = new Map<string, string>();
  const calledFnIds = new Set<string>();
  let nodeCounter = 0;
  let edgeCounter = 0;

  const getSnippet = (node: ASTNode): string => {
    if (!node || typeof node.start !== 'number') return '';
    const slice = code.slice(node.start, node.end).trim().replace(/\s+/g, ' ');
    return slice.length > 48 ? slice.slice(0, 45) + '...' : slice;
  };

  const addNode = (
    kind: GraphNodeKind,
    label: string,
    snippet: string,
    line: number,
    astNode?: ASTNode,
    loopDepth = 0,
    ownerFunctionId?: string
  ): string => {
    const id = `n${++nodeCounter}`;
    let nodeComp: ComplexityClass = hotspotByLine.get(line) ?? 'O(1)';
    if (nodeComp === 'O(1)') {
      if (loopDepth === 1) nodeComp = 'O(n)';
      else if (loopDepth === 2) nodeComp = 'O(n²)';
      else if (loopDepth >= 3) nodeComp = 'O(n³)';
    }
    nodes.push({
      id,
      kind,
      label,
      code: snippet,
      line,
      complexity: nodeComp,
      executionCount: 0,
      functionId: ownerFunctionId,
    });
    if (astNode) nodeMap.set(astNode, id);
    if (line > 0 && !lineToNodeId.has(line)) lineToNodeId.set(line, id);
    return id;
  };

  const addEdge = (
    source: string,
    target: string,
    label?: string,
    kind: CFGEdge['kind'] = 'normal'
  ) => {
    if (!source || !target) return;
    const exists = edges.some((e) => e.source === source && e.target === target && e.label === label);
    if (exists) return;
    edges.push({
      id: `e${++edgeCounter}`,
      source,
      target,
      label,
      kind,
    });
  };

  const startId = addNode('start', 'Start', t.engineProgramStart, 1);

  // Build CFG from statement list; returns array of exit node IDs
  const buildStatements = (
    stmts: ASTNode[],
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
      const line = stmt.loc?.start?.line ?? 1;

      if (stmt.type === 'FunctionDeclaration') {
        const fnName = stmt.id?.name ?? 'anonymous';
        const fnId = addNode(
          'function',
          `fn ${fnName}(${(stmt.params || []).map((p: ASTNode) => p.name).join(', ')})`,
          `function ${fnName}(...)`,
          line,
          stmt,
          loopDepth,
          ownerFunctionId
        );
        fnNameToId.set(fnName, fnId);
        // Connect function body internally and tag all body nodes with fnId
        buildStatements(stmt.body?.body || [], [fnId], loopDepth, undefined, 'normal', fnId);

        // Compute aggregate Big-O complexity and child count for this function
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

      if (stmt.type === 'IfStatement') {
        const condText = getSnippet(stmt.test);
        const condId = addNode('condition', `if (${condText})`, `if (${condText})`, line, stmt, loopDepth, ownerFunctionId);
        for (const p of currentPrev) addEdge(p, condId, pendingLabel, pendingKind);
        pendingLabel = undefined;
        pendingKind = 'normal';

        const consStmts =
          stmt.consequent.type === 'BlockStatement' ? stmt.consequent.body : [stmt.consequent];
        const trueExits = buildStatements(consStmts, [condId], loopDepth, 'true', 'true', ownerFunctionId);

        let falseExits: string[] = [];
        if (stmt.alternate) {
          const altStmts =
            stmt.alternate.type === 'BlockStatement' ? stmt.alternate.body : [stmt.alternate];
          falseExits = buildStatements(altStmts, [condId], loopDepth, 'false', 'false', ownerFunctionId);
        } else {
          falseExits = [condId];
        }
        currentPrev = [...trueExits, ...falseExits];
        continue;
      }

      if (stmt.type === 'ForStatement' || stmt.type === 'WhileStatement') {
        const condText =
          stmt.type === 'ForStatement'
            ? `for (${getSnippet(stmt.init)}; ${getSnippet(stmt.test)}; ${getSnippet(stmt.update)})`
            : `while (${getSnippet(stmt.test)})`;
        const loopId = addNode('loop', condText, condText, line, stmt, loopDepth + 1, ownerFunctionId);
        for (const p of currentPrev) addEdge(p, loopId, pendingLabel, pendingKind);
        pendingLabel = undefined;
        pendingKind = 'normal';

        const bodyStmts = stmt.body.type === 'BlockStatement' ? stmt.body.body : [stmt.body];
        const bodyExits = buildStatements(bodyStmts, [loopId], loopDepth + 1, 'loop', 'true', ownerFunctionId);
        for (const ex of bodyExits) {
          addEdge(ex, loopId, 'next', 'loop-back');
        }
        currentPrev = [loopId];
        pendingLabel = 'exit';
        pendingKind = 'false';
        continue;
      }

      if (stmt.type === 'ReturnStatement') {
        const retText = `return ${stmt.argument ? getSnippet(stmt.argument) : ''}`.trim();
        const retId = addNode('return', retText, retText, line, stmt, loopDepth, ownerFunctionId);
        for (const p of currentPrev) addEdge(p, retId, pendingLabel, pendingKind);
        pendingLabel = undefined;
        pendingKind = 'normal';
        currentPrev = [];
        continue;
      }

      const snippet = getSnippet(stmt);
      const kind: GraphNodeKind =
        stmt.type === 'ExpressionStatement' && stmt.expression?.type === 'CallExpression'
          ? 'call'
          : 'statement';
      const stmtId = addNode(kind, snippet, snippet, line, stmt, loopDepth, ownerFunctionId);
      for (const p of currentPrev) addEdge(p, stmtId, pendingLabel, pendingKind);
      pendingLabel = undefined;
      pendingKind = 'normal';
      currentPrev = [stmtId];
    }

    return currentPrev;
  };

  const finalExits = buildStatements(ast.body || [], [startId], 0);
  const lastLine = code.split('\n').length;
  const endId = addNode('end', 'End', t.engineProgramEnd, lastLine);
  for (const ex of finalExits) {
    addEdge(ex, endId);
  }

  // Embed functions into the graph by linking call sites to their function nodes
  for (const node of nodes) {
    if (node.kind === 'function' || node.kind === 'start' || node.kind === 'end') continue;
    for (const [fnName, fnId] of fnNameToId.entries()) {
      if (node.functionId === fnId) continue; // skip self-recursion edge clutter inside body
      const callRe = new RegExp(`\\b${fnName}\\s*\\(`);
      if (callRe.test(node.code)) {
        addEdge(node.id, fnId, 'call', 'call');
        calledFnIds.add(fnId);
      }
    }
  }
  // If a function is declared but not called anywhere, attach it to Start so it's embedded in the graph
  for (const fnId of fnNameToId.values()) {
    if (!calledFnIds.has(fnId)) {
      addEdge(startId, fnId, 'fn', 'call');
    }
  }

  // --- Safe AST Step-by-Step Interpreter ---
  const steps: ExecutionStep[] = [];
  const consoleOutput: string[] = [];
  let prevVars = new Map<string, string>();
  const functions = new Map<string, ASTNode>();
  const globalScope = new Map<string, unknown>();
  const scopeLabels = new WeakMap<Map<string, unknown>, string>();
  scopeLabels.set(globalScope, 'Global');
  const memoryTracker = new MemoryTracker(language);

  // Pre-register function declarations
  for (const stmt of ast.body || []) {
    if (stmt.type === 'FunctionDeclaration' && stmt.id?.name) {
      functions.set(stmt.id.name, stmt);
    }
  }

  class ReturnSignal {
    value: unknown;
    constructor(value: unknown) {
      this.value = value;
    }
  }
  class BreakSignal {}
  class ContinueSignal {}

  let prevArrays = new Map<string, string[]>();
  let prevObjects = new Map<string, { key: string; value: string }[]>();

  const snapshotVariables = (scopes: Map<string, unknown>[]): VariableSnapshot[] => {
    const merged = new Map<string, unknown>();
    for (const s of scopes) {
      for (const [k, v] of s.entries()) {
        merged.set(k, v);
      }
    }
    const result: VariableSnapshot[] = [];
    const nextPrev = new Map<string, string>();
    const nextPrevArrays = new Map<string, string[]>();
    const nextPrevObjects = new Map<string, { key: string; value: string }[]>();
    for (const [name, val] of merged.entries()) {
      const formatted = formatValue(val);
      const oldVal = prevVars.get(name);
      const isNew = oldVal === undefined;
      const changed = !isNew && oldVal !== formatted;
      let arrayItems: string[] | undefined;
      let previousArrayItems: string[] | undefined;
      let objectEntries: { key: string; value: string }[] | undefined;
      let previousObjectEntries: { key: string; value: string }[] | undefined;
      if (Array.isArray(val)) {
        arrayItems = val.slice(0, 32).map((item) => formatValue(item));
        previousArrayItems = prevArrays.get(name);
        nextPrevArrays.set(name, arrayItems);
      } else if (val !== null && typeof val === 'object' && !isClosureValue(val)) {
        objectEntries = Object.entries(val as Record<string, unknown>)
          .slice(0, 16)
          .map(([k, v]) => ({ key: k, value: formatValue(v) }));
        previousObjectEntries = prevObjects.get(name);
        nextPrevObjects.set(name, objectEntries);
      }
      result.push({
        name,
        value: formatted,
        type: getValueType(val),
        changed,
        previousValue: changed ? oldVal : undefined,
        isNew,
        arrayItems,
        previousArrayItems,
        objectEntries,
        previousObjectEntries,
      });
      nextPrev.set(name, formatted);
    }
    prevVars = nextPrev;
    prevArrays = nextPrevArrays;
    prevObjects = nextPrevObjects;
    return result;
  };

  const buildScopeSnapshot = (
    scopes: Map<string, unknown>[],
    variables: VariableSnapshot[]
  ): ScopeFrameSnapshot[] => {
    const refByName = new Map<string, string>();
    for (const v of variables) {
      if (v.refId) refByName.set(v.name, v.refId);
    }
    const frames: ScopeFrameSnapshot[] = [];
    const activeSet = new Set(scopes);

    scopes.forEach((sc, idx) => {
      const label = scopeLabels.get(sc);
      if (!label && sc.size === 0) return;
      frames.push({
        id: `scope-${idx}-${label ?? 'block'}`,
        label: label ?? `Block #${idx}`,
        kind: idx === 0 ? 'global' : 'function',
        variables: Array.from(sc.entries()).map(([k, v]) => ({
          name: k,
          value: formatValue(v),
          refId: refByName.get(k),
        })),
      });
    });

    // Also include retained closure lexical environments referenced by variables in active scopes
    const seenClosureScopes = new Set<Map<string, unknown>>();
    for (const sc of scopes) {
      for (const [varName, val] of sc.entries()) {
        if (!isClosureValue(val)) continue;
        val.capturedScopes.forEach((capScope, idx) => {
          if (idx === 0 || activeSet.has(capScope) || seenClosureScopes.has(capScope)) return;
          if (capScope.size === 0) return;
          seenClosureScopes.add(capScope);
          frames.push({
            id: `closure-${varName}-${idx}`,
            label: val.capturedLabels[idx] || 'Closure',
            kind: 'closure',
            retainedBy: varName,
            variables: Array.from(capScope.entries()).map(([k, v]) => ({
              name: k,
              value: formatValue(v),
            })),
          });
        });
      }
    }

    return frames;
  };

  const recordStep = (nodeId: string, line: number, description: string, scopes: Map<string, unknown>[]) => {
    if (steps.length >= MAX_STEPS) return;
    const cfgNode = nodes.find((n) => n.id === nodeId);
    if (cfgNode) cfgNode.executionCount += 1;
    const merged = new Map<string, unknown>();
    for (const s of scopes) {
      for (const [k, v] of s.entries()) {
        merged.set(k, v);
      }
    }
    const variables = snapshotVariables(scopes);
    const memory = memoryTracker.measureScope(merged.entries(), variables);
    const scopeFrames = buildScopeSnapshot(scopes, variables);
    steps.push({
      stepIndex: steps.length,
      nodeId,
      line,
      description,
      variables,
      consoleOutput: [...consoleOutput],
      complexityAtStep: cfgNode?.complexity ?? 'O(1)',
      memory,
      scopes: scopeFrames,
    });
  };

  const getVar = (name: string, scopes: Map<string, unknown>[]): unknown => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) return scopes[i].get(name);
    }
    if (name === 'Math') return Math;
    return undefined;
  };

  const setVar = (name: string, val: unknown, scopes: Map<string, unknown>[]) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) {
        scopes[i].set(name, val);
        return;
      }
    }
    scopes[scopes.length - 1].set(name, val);
  };

  const evalExpr = (expr: ASTNode, scopes: Map<string, unknown>[]): unknown => {
    if (!expr || steps.length >= MAX_STEPS) return undefined;

    switch (expr.type) {
      case 'Literal':
        return expr.value;
      case 'Identifier':
        return getVar(expr.name, scopes);
      case 'ArrayExpression': {
        const arr: unknown[] = [];
        for (const el of expr.elements) {
          if (el && el.type === 'SpreadElement') {
            const spreadVal = evalExpr(el.argument, scopes);
            if (Array.isArray(spreadVal)) arr.push(...spreadVal);
          } else {
            arr.push(evalExpr(el, scopes));
          }
        }
        return arr;
      }
      case 'ObjectExpression': {
        const obj: Record<string, unknown> = {};
        for (const prop of expr.properties) {
          if (prop.type === 'SpreadElement') {
            const spreadVal = evalExpr(prop.argument, scopes);
            if (spreadVal && typeof spreadVal === 'object' && !Array.isArray(spreadVal)) {
              Object.assign(obj, spreadVal);
            }
          } else {
            const key = prop.key.type === 'Identifier' ? prop.key.name : String(evalExpr(prop.key, scopes));
            obj[key] = evalExpr(prop.value, scopes);
          }
        }
        return obj;
      }
      case 'UnaryExpression': {
        const arg = evalExpr(expr.argument, scopes);
        switch (expr.operator) {
          case '-': return -(arg as number);
          case '+': return +(arg as number);
          case '!': return !arg;
          case 'typeof': return typeof arg;
          default: return undefined;
        }
      }
      case 'UpdateExpression': {
        const name = expr.argument?.name;
        const cur = Number(getVar(name, scopes) ?? 0);
        const next = expr.operator === '++' ? cur + 1 : cur - 1;
        setVar(name, next, scopes);
        return expr.prefix ? next : cur;
      }
      case 'BinaryExpression': {
        const l = evalExpr(expr.left, scopes) as number;
        const r = evalExpr(expr.right, scopes) as number;
        switch (expr.operator) {
          case '+': return (l as unknown as number) + (r as unknown as number);
          case '-': return l - r;
          case '*': return l * r;
          case '/': return l / r;
          case '%': return l % r;
          case '**': return l ** r;
          case '<': return l < r;
          case '<=': return l <= r;
          case '>': return l > r;
          case '>=': return l >= r;
          case '==': return l == r;
          case '===': return l === r;
          case '!=': return l != r;
          case '!==': return l !== r;
          case '>>': return l >> r;
          case '<<': return l << r;
          default: return undefined;
        }
      }
      case 'LogicalExpression': {
        const l = evalExpr(expr.left, scopes);
        if (expr.operator === '&&') return l ? evalExpr(expr.right, scopes) : l;
        if (expr.operator === '||') return l ? l : evalExpr(expr.right, scopes);
        return l ?? evalExpr(expr.right, scopes);
      }
      case 'ConditionalExpression':
        return evalExpr(expr.test, scopes)
          ? evalExpr(expr.consequent, scopes)
          : evalExpr(expr.alternate, scopes);
      case 'AssignmentExpression': {
        const rightVal = evalExpr(expr.right, scopes);
        if (expr.left.type === 'Identifier') {
          const name = expr.left.name;
          const cur = getVar(name, scopes) as number;
          let finalVal = rightVal;
          if (expr.operator === '+=') finalVal = cur + (rightVal as number);
          else if (expr.operator === '-=') finalVal = cur - (rightVal as number);
          else if (expr.operator === '*=') finalVal = cur * (rightVal as number);
          else if (expr.operator === '/=') finalVal = cur / (rightVal as number);
          setVar(name, finalVal, scopes);
          return finalVal;
        }
        if (expr.left.type === 'MemberExpression') {
          const obj = evalExpr(expr.left.object, scopes) as Record<string, unknown>;
          const prop = expr.left.computed
            ? String(evalExpr(expr.left.property, scopes))
            : expr.left.property.name;
          if (obj && typeof obj === 'object') {
            obj[prop] = rightVal;
          }
          return rightVal;
        }
        return rightVal;
      }
      case 'MemberExpression': {
        const obj = evalExpr(expr.object, scopes) as Record<string, unknown>;
        if (obj == null) return undefined;
        const prop = expr.computed
          ? String(evalExpr(expr.property, scopes))
          : expr.property.name;
        return obj[prop];
      }
      case 'CallExpression': {
        // console.log(...)
        if (
          expr.callee.type === 'MemberExpression' &&
          expr.callee.object?.name === 'console' &&
          expr.callee.property?.name === 'log'
        ) {
          const args = expr.arguments.map((a: ASTNode) => {
            const v = evalExpr(a, scopes);
            return typeof v === 'string' ? v : formatValue(v);
          });
          consoleOutput.push(args.join(' '));
          return undefined;
        }

        // Array/Math method calls
        if (expr.callee.type === 'MemberExpression') {
          const obj = evalExpr(expr.callee.object, scopes) as Record<string, unknown>;
          const method = expr.callee.property?.name;
          const args = expr.arguments.map((a: ASTNode) => evalExpr(a, scopes));
          if (obj === (Math as unknown)) {
            const fn = (Math as unknown as Record<string, (...a: unknown[]) => unknown>)[method];
            return typeof fn === 'function' ? fn(...args) : undefined;
          }
          if (Array.isArray(obj)) {
            if (method === 'push') return obj.push(...args);
            if (method === 'pop') return obj.pop();
            if (method === 'shift') return obj.shift();
            if (method === 'slice') return obj.slice(args[0] as number, args[1] as number);
            if (method === 'includes') return obj.includes(args[0]);
            if (method === 'indexOf') return obj.indexOf(args[0]);
            if (method === 'join') return obj.join(args[0] as string);
            if (method === 'reverse') return obj.reverse();
            if (method === 'sort') return obj.sort((a, b) => Number(a) - Number(b));
          }
          return undefined;
        }

        // User-defined function or closure call
        if (expr.callee.type === 'Identifier') {
          const fnName = expr.callee.name;
          const maybeClosure = getVar(fnName, scopes);
          if (isClosureValue(maybeClosure)) {
            const args = expr.arguments.map((a: ASTNode) => evalExpr(a, scopes));
            const fnScope = new Map<string, unknown>();
            scopeLabels.set(fnScope, `${fnName}()`);
            (maybeClosure.params || []).forEach((p: ASTNode, idx: number) => {
              if (p.name) fnScope.set(p.name, args[idx]);
            });
            const callScopes = [...maybeClosure.capturedScopes, fnScope];
            const callLine = expr.loc?.start?.line ?? 1;
            const callNid = nodeMap.get(expr) ?? lineToNodeId.get(callLine) ?? startId;
            recordStep(
              callNid,
              callLine,
              t.engineFunctionCall(fnName, args.map(formatValue).join(', ')),
              callScopes
            );
            try {
              if (maybeClosure.body?.type === 'BlockStatement') {
                execBlock(maybeClosure.body.body || [], callScopes);
              } else {
                return evalExpr(maybeClosure.body, callScopes);
              }
            } catch (sig) {
              if (sig instanceof ReturnSignal) return sig.value;
              throw sig;
            }
            return undefined;
          }

          const fnDecl = functions.get(fnName);
          if (fnDecl) {
            const args = expr.arguments.map((a: ASTNode) => evalExpr(a, scopes));
            const fnScope = new Map<string, unknown>();
            scopeLabels.set(fnScope, `${fnName}()`);
            (fnDecl.params || []).forEach((p: ASTNode, idx: number) => {
              if (p.name) fnScope.set(p.name, args[idx]);
            });
            const fnNodeId = nodeMap.get(fnDecl) ?? startId;
            recordStep(
              fnNodeId,
              fnDecl.loc?.start?.line ?? 1,
              t.engineFunctionCall(fnName, args.map(formatValue).join(', ')),
              [...scopes, fnScope]
            );
            try {
              execBlock(fnDecl.body.body || [], [...scopes, fnScope]);
            } catch (sig) {
              if (sig instanceof ReturnSignal) return sig.value;
              throw sig;
            }
          }
        }
        return undefined;
      }
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const closure: ClosureValue = {
          __isClosure: true,
          name: expr.id?.name || 'fn',
          params: expr.params || [],
          body: expr.body,
          capturedScopes: [...scopes],
          capturedLabels: scopes.map((s) => scopeLabels.get(s) ?? 'Scope'),
        };
        return closure;
      }
      default:
        return undefined;
    }
  };

  const execStmt = (stmt: ASTNode, scopes: Map<string, unknown>[]) => {
    if (!stmt || steps.length >= MAX_STEPS) return;
    const line = stmt.loc?.start?.line ?? 1;
    const nid = nodeMap.get(stmt) ?? lineToNodeId.get(line) ?? startId;

    switch (stmt.type) {
      case 'FunctionDeclaration': {
        // If declared inside another function, capture lexical scopes as a closure
        if (scopes.length > 1 && stmt.id?.name) {
          const closure: ClosureValue = {
            __isClosure: true,
            name: stmt.id.name,
            params: stmt.params || [],
            body: stmt.body,
            capturedScopes: [...scopes],
            capturedLabels: scopes.map((s) => scopeLabels.get(s) ?? 'Scope'),
          };
          scopes[scopes.length - 1].set(stmt.id.name, closure);
        }
        return;
      }
      case 'VariableDeclaration': {
        for (const decl of stmt.declarations) {
          const val = decl.init ? evalExpr(decl.init, scopes) : undefined;
          scopes[scopes.length - 1].set(decl.id.name, val);
        }
        recordStep(nid, line, getSnippet(stmt), scopes);
        return;
      }
      case 'ExpressionStatement': {
        evalExpr(stmt.expression, scopes);
        recordStep(nid, line, getSnippet(stmt), scopes);
        return;
      }
      case 'BlockStatement': {
        execBlock(stmt.body || [], [...scopes, new Map()]);
        return;
      }
      case 'IfStatement': {
        const cond = Boolean(evalExpr(stmt.test, scopes));
        recordStep(nid, line, `if (${getSnippet(stmt.test)}) → ${cond ? 'true' : 'false'}`, scopes);
        if (cond) {
          execStmt(stmt.consequent, scopes);
        } else if (stmt.alternate) {
          execStmt(stmt.alternate, scopes);
        }
        return;
      }
      case 'ForStatement': {
        const loopScope = new Map<string, unknown>();
        const innerScopes = [...scopes, loopScope];
        if (stmt.init) {
          if (stmt.init.type === 'VariableDeclaration') {
            for (const decl of stmt.init.declarations) {
              loopScope.set(decl.id.name, decl.init ? evalExpr(decl.init, innerScopes) : undefined);
            }
          } else {
            evalExpr(stmt.init, innerScopes);
          }
        }
        while (steps.length < MAX_STEPS) {
          const cond = stmt.test ? Boolean(evalExpr(stmt.test, innerScopes)) : true;
          recordStep(nid, line, t.engineLoopCheck(getSnippet(stmt.test), cond), innerScopes);
          if (!cond) break;
          try {
            execStmt(stmt.body, innerScopes);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (!(sig instanceof ContinueSignal)) throw sig;
          }
          if (stmt.update) evalExpr(stmt.update, innerScopes);
        }
        return;
      }
      case 'WhileStatement': {
        while (steps.length < MAX_STEPS) {
          const cond = Boolean(evalExpr(stmt.test, scopes));
          recordStep(nid, line, `while (${getSnippet(stmt.test)}) → ${cond}`, scopes);
          if (!cond) break;
          try {
            execStmt(stmt.body, scopes);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (!(sig instanceof ContinueSignal)) throw sig;
          }
        }
        return;
      }
      case 'ReturnStatement': {
        const val = stmt.argument ? evalExpr(stmt.argument, scopes) : undefined;
        recordStep(nid, line, `return ${formatValue(val)}`, scopes);
        throw new ReturnSignal(val);
      }
      case 'BreakStatement':
        throw new BreakSignal();
      case 'ContinueStatement':
        throw new ContinueSignal();
    }
  };

  const execBlock = (stmts: ASTNode[], scopes: Map<string, unknown>[]) => {
    for (const stmt of stmts) {
      if (steps.length >= MAX_STEPS) break;
      execStmt(stmt, scopes);
    }
  };

  recordStep(startId, 1, t.engineExecutionStart, [globalScope]);
  try {
    execBlock(ast.body || [], [globalScope]);
  } catch (sig) {
    if (!(sig instanceof ReturnSignal)) {
      // Ignore runtime errors gracefully and show trace up to that point
    }
  }
  recordStep(endId, lastLine, t.engineExecutionEnd, [globalScope]);

  return {
    language,
    nodes,
    edges,
    steps,
    complexity,
    mode: 'real-js',
  };
}
