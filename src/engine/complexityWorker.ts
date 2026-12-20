import { analyzeCode } from './index';
import type { SupportedLanguage } from './types';
import type { Locale } from '../i18n';

export const SAMPLE_SIZES = [5, 10, 20, 40] as const;

export const JS_MAX_STEPS = 400;
export const UNIVERSAL_MAX_STEPS = 300;

export interface ComplexityWorkerRequest {
  requestId: number;
  code: string;
  language: SupportedLanguage;
  locale: Locale;
  bigO: string;
  baseStepsCount: number;
}

export interface ComplexityPoint {
  n: number;
  empirical: number;
  theoretical: number;
  capped: boolean;
}

export interface ComplexityWorkerResponse {
  requestId: number;
  points: ComplexityPoint[];
  usedFallback: boolean;
  hitLimit: boolean;
  stepLimit: number;
}

function makeArray(n: number): number[] {
  const arr: number[] = [];
  let seed = 42;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    arr.push((seed % 97) + 1);
  }
  return arr;
}

function evalBigO(bigO: string, n: number): number {
  const norm = bigO.replace(/\s+/g, '').toLowerCase();
  if (norm.includes('2ⁿ') || norm.includes('2^n')) return Math.min(Math.pow(2, n), 1e6);
  if (norm.includes('n³') || norm.includes('n^3')) return n * n * n;
  if (norm.includes('n²') || norm.includes('n^2')) return n * n;
  if (norm.includes('nlogn')) return n * Math.max(1, Math.log2(n));
  if (norm.includes('logn')) return Math.max(1, Math.log2(n));
  if (norm.includes('(n)')) return n;
  return 1;
}

function scaleCodeToN(code: string, n: number): { scaled: string; didScale: boolean } {
  const arrayRegex = /\[\s*-?\d+(?:\s*,\s*-?\d+)+\s*\]/;
  if (arrayRegex.test(code)) {
    const newArr = `[${makeArray(n).join(', ')}]`;
    return { scaled: code.replace(arrayRegex, newArr), didScale: true };
  }

  const nRegex = /(\b(?:let|const|var)?\s*n\s*=\s*)\d+/;
  if (nRegex.test(code)) {
    return { scaled: code.replace(nRegex, `$1${n}`), didScale: true };
  }

  return { scaled: code, didScale: false };
}

export function computeComplexityData(
  req: ComplexityWorkerRequest
): ComplexityWorkerResponse {
  const rawEmpirical: { n: number; steps: number; capped: boolean }[] = [];
  let didScaleAny = false;
  let hitLimit = false;
  let stepLimit = JS_MAX_STEPS;

  for (const n of SAMPLE_SIZES) {
    const { scaled, didScale } = scaleCodeToN(req.code, n);
    if (didScale) didScaleAny = true;
    try {
      const res = analyzeCode(scaled, req.language, req.locale);
      const limit = res.mode === 'real-js' ? JS_MAX_STEPS : UNIVERSAL_MAX_STEPS;
      stepLimit = limit;
      const capped = didScale && res.steps.length >= limit;
      if (capped) hitLimit = true;
      rawEmpirical.push({ n, steps: Math.max(1, res.steps.length), capped });
    } catch {
      rawEmpirical.push({ n, steps: Math.max(1, req.baseStepsCount), capped: false });
    }
  }

  const anchorN = SAMPLE_SIZES[0];
  const anchorTheory = evalBigO(req.bigO, anchorN);
  const anchorSteps = didScaleAny
    ? rawEmpirical[0].steps
    : Math.max(1, req.baseStepsCount);
  const scaleFactor = anchorSteps / Math.max(1, anchorTheory);

  const points: ComplexityPoint[] = rawEmpirical.map((item) => {
    const theoretical = Math.max(
      1,
      Math.round(evalBigO(req.bigO, item.n) * scaleFactor)
    );
    return {
      n: item.n,
      empirical: didScaleAny ? item.steps : theoretical,
      theoretical,
      capped: item.capped,
    };
  });

  return {
    requestId: req.requestId,
    points,
    usedFallback: !didScaleAny,
    hitLimit,
    stepLimit,
  };
}

// Run as Web Worker listener when loaded via new Worker(...)
if (typeof window === 'undefined' && typeof self !== 'undefined') {
  self.onmessage = (event: MessageEvent<ComplexityWorkerRequest>) => {
    const result = computeComplexityData(event.data);
    self.postMessage(result);
  };
}
