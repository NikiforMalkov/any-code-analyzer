/**
 * Randomizes input literals (arrays, C++ initializer lists, target, n/input, numeric object fields)
 * in example or user source code while preserving algorithm semantics (e.g. sorted arrays for binary search).
 */

export interface RandomizeOptions {
  /** Override length for numeric array literals (e.g. 2..24). If omitted, keeps existing length. */
  arrayLength?: number;
  /** Override value for Fibonacci `input` or Factorial `n`. */
  scalarN?: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isSortedAscending(nums: number[]): boolean {
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < nums[i - 1]) return false;
  }
  return true;
}

function generateRandomArray(length: number, sorted: boolean): number[] {
  const maxVal = sorted ? Math.max(25, length * 8) : Math.max(20, length * 4);
  if (sorted) {
    const set = new Set<number>();
    while (set.size < length) {
      set.add(randInt(1, maxVal));
    }
    return Array.from(set).sort((a, b) => a - b);
  }
  return Array.from({ length }, () => randInt(1, Math.min(99, maxVal)));
}

export function randomizeCodeInputs(code: string, options: RandomizeOptions = {}): string {
  let result = code;
  let lastSortedArray: number[] | null = null;
  let lastArrayLength: number | null = null;

  // 1. JS / Python / PHP numeric array literals: [5, 2, 8, 1]
  result = result.replace(/\[\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*\]/g, (_match, inner: string) => {
    const nums = inner.split(',').map((s) => Number(s.trim()));
    if (nums.length < 2 || nums.some((n) => Number.isNaN(n))) return _match;
    const len = options.arrayLength && options.arrayLength >= 2 ? options.arrayLength : nums.length;
    const sorted = isSortedAscending(nums) && !code.includes('CoW') && nums.length >= 4;
    const next = generateRandomArray(len, sorted);
    lastArrayLength = len;
    if (sorted) lastSortedArray = next;
    return `[${next.join(', ')}]`;
  });

  // 2. C++ / Java / Go style numeric initializer lists: int nums[5] = {3, 9, 2, 11, 6}
  result = result.replace(
    /(\b\w+\s*\[)(\d+)(\]\s*=\s*\{)\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*(\})/g,
    (_match, before: string, oldLen: string, mid: string, inner: string, close: string) => {
      const nums = inner.split(',').map((s) => Number(s.trim()));
      if (nums.length < 2 || nums.some((n) => Number.isNaN(n))) return _match;
      const len = options.arrayLength && options.arrayLength >= 2 ? options.arrayLength : Number(oldLen) || nums.length;
      const sorted = isSortedAscending(nums);
      const next = generateRandomArray(len, sorted);
      lastArrayLength = len;
      if (sorted) lastSortedArray = next;
      return `${before}${len}${mid}${next.join(', ')}${close}`;
    }
  );

  // Generic initializer list without explicit size: = {3, 9, 2, 11, 6}
  result = result.replace(
    /(=\s*\{)\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*(\})/g,
    (_match, open: string, inner: string, close: string) => {
      const nums = inner.split(',').map((s) => Number(s.trim()));
      if (nums.length < 2 || nums.some((n) => Number.isNaN(n))) return _match;
      // Skip if already updated above with matching length
      if (lastArrayLength !== null && nums.length === lastArrayLength) return _match;
      const len = options.arrayLength && options.arrayLength >= 2 ? options.arrayLength : nums.length;
      const sorted = isSortedAscending(nums);
      const next = generateRandomArray(len, sorted);
      lastArrayLength = len;
      if (sorted) lastSortedArray = next;
      return `${open}${next.join(', ')}${close}`;
    }
  );

  // Sync loop bounds / right pointer if array length changed
  if (lastArrayLength !== null) {
    const len = lastArrayLength;
    result = result.replace(/(\bright\s*=\s*)\d+/, `$1${len - 1}`);
    result = result.replace(/(\bfor\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*)\d+(\s*;)/, `$1${len}$2`);
  }

  // 3. Binary/linear search target = <num>
  if (lastSortedArray !== null) {
    const arr = lastSortedArray as number[];
    result = result.replace(/(\btarget\s*=\s*)-?\d+/, (_m, prefix: string) => {
      if (Math.random() < 0.8) {
        return `${prefix}${arr[randInt(0, arr.length - 1)]}`;
      }
      return `${prefix}${arr[arr.length - 1] + randInt(1, 7)}`;
    });
  }

  // 4. Fibonacci-like `let input = 4;` (keep 2..7 if specified, else 3..6)
  result = result.replace(/(\b(?:let|const|var)\s+input\s*=\s*)\d+/g, (_m, prefix: string) => {
    const n = options.scalarN !== undefined ? Math.max(2, Math.min(7, options.scalarN)) : randInt(3, 6);
    return `${prefix}${n}`;
  });
  result = result.replace(/fib\(\d+\)/g, (m) => {
    const matchInput = result.match(/\binput\s*=\s*(\d+)/);
    return matchInput ? `fib(${matchInput[1]})` : m;
  });

  // 5. Factorial-like `n := 5;` (keep 2..12 if specified, else 3..8)
  result = result.replace(/(\bn\s*:=\s*)\d+/g, (_m, prefix: string) => {
    const n = options.scalarN !== undefined ? Math.max(2, Math.min(12, options.scalarN)) : randInt(3, 8);
    return `${prefix}${n}`;
  });

  // 6. JS Object literal numeric fields: { name: "Ada", score: 10, level: 1 }
  result = result.replace(
    /(\b(?:score|level|age|count|value)\s*:\s*)\d+/g,
    (_m, prefix: string) => {
      if (prefix.includes('level')) return `${prefix}${randInt(1, 9)}`;
      if (prefix.includes('score')) return `${prefix}${randInt(5, 95)}`;
      return `${prefix}${randInt(1, 50)}`;
    }
  );

  return result;
}
