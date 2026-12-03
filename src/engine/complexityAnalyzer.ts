import { translations, type Locale } from '../i18n';
import type { ComplexityClass, ComplexityHotspot, ComplexityInfo } from './types';

const COMPLEXITY_RANK: Record<ComplexityClass, number> = {
  'O(1)': 1,
  'O(log n)': 2,
  'O(n)': 3,
  'O(n log n)': 4,
  'O(n²)': 5,
  'O(n³)': 6,
  'O(2ⁿ)': 7,
};

export function maxComplexity(a: ComplexityClass, b: ComplexityClass): ComplexityClass {
  return COMPLEXITY_RANK[a] >= COMPLEXITY_RANK[b] ? a : b;
}

export function getComplexityColor(c: ComplexityClass): {
  bg: string;
  text: string;
  border: string;
  badge: string;
} {
  switch (c) {
    case 'O(1)':
      return {
        bg: 'rgba(16, 185, 129, 0.14)',
        text: '#34d399',
        border: 'rgba(16, 185, 129, 0.4)',
        badge: '#10b981',
      };
    case 'O(log n)':
      return {
        bg: 'rgba(6, 182, 212, 0.14)',
        text: '#22d3ee',
        border: 'rgba(6, 182, 212, 0.4)',
        badge: '#06b6d4',
      };
    case 'O(n)':
      return {
        bg: 'rgba(59, 130, 246, 0.14)',
        text: '#60a5fa',
        border: 'rgba(59, 130, 246, 0.4)',
        badge: '#3b82f6',
      };
    case 'O(n log n)':
      return {
        bg: 'rgba(245, 158, 11, 0.14)',
        text: '#fbbf24',
        border: 'rgba(245, 158, 11, 0.4)',
        badge: '#f59e0b',
      };
    case 'O(n²)':
      return {
        bg: 'rgba(249, 115, 22, 0.16)',
        text: '#fb923c',
        border: 'rgba(249, 115, 22, 0.45)',
        badge: '#f97316',
      };
    case 'O(n³)':
    case 'O(2ⁿ)':
      return {
        bg: 'rgba(239, 68, 68, 0.16)',
        text: '#f87171',
        border: 'rgba(239, 68, 68, 0.45)',
        badge: '#ef4444',
      };
  }
}

export function analyzeComplexity(code: string, locale: Locale = 'ru'): ComplexityInfo {
  const t = translations[locale];
  const lines = code.split('\n');
  const hotspots: ComplexityHotspot[] = [];

  let overallTime: ComplexityClass = 'O(1)';
  let overallSpace: ComplexityClass = 'O(1)';
  const reasons: string[] = [];

  // Track loop nesting (both brace-based and indentation-based)
  const isPythonStyle =
    /\bdef\s+\w+.*:/.test(code) ||
    (/\bfor\s+\w+\s+in\s+/.test(code) && !/\{/.test(code));

  interface LoopFrame {
    indent: number;
    braceDepth: number;
    isLog: boolean;
    line: number;
  }

  const loopStack: LoopFrame[] = [];
  let braceDepth = 0;

  // Detect function names for recursion detection
  const funcNames: { name: string; startLine: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const fnMatch =
      trimmed.match(/^(?:async\s+)?function\s+(\w+)\s*\(/) ||
      trimmed.match(/^def\s+(\w+)\s*\(/) ||
      trimmed.match(/^fn\s+(\w+)\s*\(/) ||
      trimmed.match(/^func\s+(\w+)\s*\(/) ||
      trimmed.match(/^(?:public|private|protected)?\s*(?:static\s+)?(?:int|void|double|float|bool|string|String|auto|long)\s+(\w+)\s*\(/);
    if (fnMatch && fnMatch[1] !== 'main' && fnMatch[1] !== 'if' && fnMatch[1] !== 'for' && fnMatch[1] !== 'while') {
      funcNames.push({ name: fnMatch[1], startLine: i + 1 });
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const lineNum = i + 1;
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
      continue;
    }

    const indent = raw.search(/\S/);

    // Pop expired loops
    if (isPythonStyle) {
      while (loopStack.length > 0 && indent <= loopStack[loopStack.length - 1].indent) {
        loopStack.pop();
      }
    } else {
      const closes = (trimmed.match(/\}/g) || []).length;
      if (trimmed.startsWith('}')) {
        braceDepth = Math.max(0, braceDepth - closes);
        while (loopStack.length > 0 && braceDepth < loopStack[loopStack.length - 1].braceDepth) {
          loopStack.pop();
        }
      }
    }

    // Detect loop start
    const isLoop = /^(for|while)\b/.test(trimmed);
    if (isLoop) {
      // Check next ~10 lines for logarithmic step (mid, // 2, /= 2, *= 2, >> 1)
      const lookahead = lines.slice(i, Math.min(lines.length, i + 12)).join('\n');
      const isLog =
        /(\*=|\/=)\s*2\b/.test(trimmed) ||
        /\bmid\s*=/.test(lookahead) ||
        /(>>\s*1|\/\/\s*2|Math\.floor\([^)]*\/\s*2\))/.test(lookahead);

      const opens = (trimmed.match(/\{/g) || []).length;
      const nextDepth = braceDepth + (opens > 0 ? opens : 1);

      loopStack.push({
        indent,
        braceDepth: nextDepth,
        isLog,
        line: lineNum,
      });

      const linearCount = loopStack.filter((l) => !l.isLog).length;
      const logCount = loopStack.filter((l) => l.isLog).length;

      let loopComp: ComplexityClass = 'O(n)';
      if (linearCount === 0 && logCount > 0) loopComp = 'O(log n)';
      else if (linearCount === 1 && logCount > 0) loopComp = 'O(n log n)';
      else if (linearCount === 1) loopComp = 'O(n)';
      else if (linearCount === 2) loopComp = 'O(n²)';
      else if (linearCount >= 3) loopComp = 'O(n³)';

      overallTime = maxComplexity(overallTime, loopComp);
      hotspots.push({
        line: lineNum,
        complexity: loopComp,
        label: isLog
          ? t.complexityLogLoop
          : loopStack.length > 1
            ? t.complexityNestedLoop(loopStack.length)
            : t.complexityLinearLoop,
      });
    }

    // Detect sort calls
    if (/\.sort\s*\(|\bsorted\s*\(|\bstd::sort\s*\(|\bArrays\.sort\s*\(/.test(trimmed)) {
      const sortComp: ComplexityClass = loopStack.length > 0 ? 'O(n²)' : 'O(n log n)';
      overallTime = maxComplexity(overallTime, sortComp);
      hotspots.push({
        line: lineNum,
        complexity: 'O(n log n)',
        label: t.complexityBuiltinSort,
      });
    }

    // Detect space allocations
    if (
      /new\s+(Array|Map|Set|Int32Array)/.test(trimmed) ||
      /\[\s*\]/.test(trimmed) && /(push|append|add)/.test(code) ||
      /vector\s*</.test(trimmed) ||
      /make\s*\(\[\]/.test(trimmed)
    ) {
      if (loopStack.length >= 2) {
        overallSpace = maxComplexity(overallSpace, 'O(n²)');
      } else {
        overallSpace = maxComplexity(overallSpace, 'O(n)');
      }
    }

    // Update brace depth for non-leading-close lines
    if (!isPythonStyle && !trimmed.startsWith('}')) {
      const opens = (trimmed.match(/\{/g) || []).length;
      const closes = (trimmed.match(/\}/g) || []).length;
      braceDepth = Math.max(0, braceDepth + opens - closes);
      while (loopStack.length > 0 && braceDepth < loopStack[loopStack.length - 1].braceDepth) {
        loopStack.pop();
      }
    }
  }

  // Detect recursion
  for (const fn of funcNames) {
    const callRegex = new RegExp(`\\b${fn.name}\\s*\\(`, 'g');
    let selfCalls = 0;
    let branchingLine = -1;
    for (let i = fn.startLine; i < lines.length; i++) {
      const line = lines[i];
      const matches = line.match(callRegex);
      if (matches) {
        selfCalls += matches.length;
        if (matches.length >= 2) {
          branchingLine = i + 1;
        }
      }
    }
    if (branchingLine > 0 || selfCalls >= 2) {
      overallTime = maxComplexity(overallTime, 'O(2ⁿ)');
      overallSpace = maxComplexity(overallSpace, 'O(n)');
      hotspots.push({
        line: branchingLine > 0 ? branchingLine : fn.startLine,
        complexity: 'O(2ⁿ)',
        label: t.complexityBranchingRecursion(fn.name),
      });
      reasons.push(t.complexityBranchingRecursionReason(fn.name));
    } else if (selfCalls === 1) {
      overallTime = maxComplexity(overallTime, 'O(n)');
      overallSpace = maxComplexity(overallSpace, 'O(n)');
      hotspots.push({
        line: fn.startLine,
        complexity: 'O(n)',
        label: t.complexityLinearRecursion(fn.name),
      });
      reasons.push(t.complexityLinearRecursionReason(fn.name));
    }
  }

  if (reasons.length === 0) {
    switch (overallTime) {
      case 'O(1)':
        reasons.push(t.complexityReasonO1);
        break;
      case 'O(log n)':
        reasons.push(t.complexityReasonOLogN);
        break;
      case 'O(n)':
        reasons.push(t.complexityReasonON);
        break;
      case 'O(n log n)':
        reasons.push(t.complexityReasonONLogN);
        break;
      case 'O(n²)':
        reasons.push(t.complexityReasonON2);
        break;
      case 'O(n³)':
        reasons.push(t.complexityReasonON3);
        break;
      case 'O(2ⁿ)':
        reasons.push(t.complexityReasonO2N);
        break;
    }
  }

  return {
    time: overallTime,
    space: overallSpace,
    reason: reasons.join('. '),
    hotspots,
  };
}
