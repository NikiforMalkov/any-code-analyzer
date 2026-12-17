import type {
  GcStrategy,
  MemoryRegion,
  MemorySnapshot,
  ResolvedLanguage,
  VariableSnapshot,
} from './types';

export interface ValueMemoryEstimate {
  bytes: number;
  region: MemoryRegion;
  stackBytes: number;
  heapBytes: number;
}

export interface LanguageMemoryProfile {
  id: ResolvedLanguage;
  modelName: string;
  supportsHeapReferences: boolean;
  supportsClosures: boolean;
  gcStrategy: GcStrategy;
  estimateValue: (val: unknown) => ValueMemoryEstimate;
}

function alignTo(bytes: number, alignment: number): number {
  return Math.ceil(bytes / alignment) * alignment;
}

function estimateJsValue(val: unknown): ValueMemoryEstimate {
  if (val === null || val === undefined) {
    return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
  }
  if (typeof val === 'boolean' || typeof val === 'number') {
    return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    const heap = alignTo(24 + val.length * 2, 8);
    return { bytes: 8 + heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    let elemHeap = 0;
    for (const item of val) {
      const est = estimateJsValue(item);
      elemHeap += est.heapBytes;
    }
    const heap = alignTo(32 + val.length * 8 + elemHeap, 8);
    return { bytes: 8 + heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    let propHeap = 0;
    for (const [, v] of entries) {
      propHeap += estimateJsValue(v).heapBytes;
    }
    const heap = alignTo(48 + entries.length * 16 + propHeap, 8);
    return { bytes: 8 + heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
}

function estimatePythonValue(val: unknown): ValueMemoryEstimate {
  // CPython 64-bit: every value is a heap-allocated PyObject referenced by an 8B pointer
  if (val === null || val === undefined) {
    return { bytes: 16, region: 'heap', stackBytes: 8, heapBytes: 16 };
  }
  if (typeof val === 'boolean') {
    return { bytes: 28, region: 'heap', stackBytes: 8, heapBytes: 28 };
  }
  if (typeof val === 'number') {
    const heap = Number.isInteger(val) ? 28 : 24;
    return { bytes: heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  if (typeof val === 'string') {
    const heap = 49 + val.length;
    return { bytes: heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    let itemsHeap = 0;
    for (const item of val) {
      itemsHeap += estimatePythonValue(item).heapBytes;
    }
    const heap = 56 + val.length * 8 + itemsHeap;
    return { bytes: heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    let itemsHeap = 0;
    for (const [k, v] of entries) {
      itemsHeap += 49 + k.length + estimatePythonValue(v).heapBytes;
    }
    const heap = 64 + entries.length * 24 + itemsHeap;
    return { bytes: heap, region: 'heap', stackBytes: 8, heapBytes: heap };
  }
  return { bytes: 24, region: 'heap', stackBytes: 8, heapBytes: 24 };
}

function estimateCppValue(val: unknown): ValueMemoryEstimate {
  if (typeof val === 'boolean') {
    return { bytes: 1, region: 'stack', stackBytes: 1, heapBytes: 0 };
  }
  if (typeof val === 'number') {
    const sz = Number.isInteger(val) ? 4 : 8;
    return { bytes: sz, region: 'stack', stackBytes: sz, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    // std::string SSO (32B on stack, heap buffer if > 15 chars)
    const heap = val.length > 15 ? val.length + 1 : 0;
    return {
      bytes: 32 + heap,
      region: heap > 0 ? 'heap' : 'stack',
      stackBytes: 32,
      heapBytes: heap,
    };
  }
  if (Array.isArray(val)) {
    const elemSize = val.length > 0 && typeof val[0] === 'number' && !Number.isInteger(val[0]) ? 8 : 4;
    const total = val.length * elemSize;
    return { bytes: total, region: 'stack', stackBytes: total, heapBytes: 0 };
  }
  return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
}

function estimateJavaValue(val: unknown): ValueMemoryEstimate {
  if (typeof val === 'boolean') {
    return { bytes: 1, region: 'stack', stackBytes: 1, heapBytes: 0 };
  }
  if (typeof val === 'number') {
    const sz = Number.isInteger(val) ? 4 : 8;
    return { bytes: sz, region: 'stack', stackBytes: sz, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    const heap = alignTo(40 + val.length * 2, 8);
    return { bytes: 4 + heap, region: 'heap', stackBytes: 4, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    const heap = alignTo(16 + val.length * 4, 8);
    return { bytes: 4 + heap, region: 'heap', stackBytes: 4, heapBytes: heap };
  }
  return { bytes: 16, region: 'heap', stackBytes: 4, heapBytes: 16 };
}

function estimateGoValue(val: unknown): ValueMemoryEstimate {
  if (typeof val === 'boolean') {
    return { bytes: 1, region: 'stack', stackBytes: 1, heapBytes: 0 };
  }
  if (typeof val === 'number') {
    return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    const heap = val.length;
    return { bytes: 16 + heap, region: 'heap', stackBytes: 16, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    // Go slice: 24B header on stack + backing array on heap
    const heap = val.length * 8;
    return { bytes: 24 + heap, region: 'heap', stackBytes: 24, heapBytes: heap };
  }
  return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
}

function estimateRustValue(val: unknown): ValueMemoryEstimate {
  if (typeof val === 'boolean') {
    return { bytes: 1, region: 'stack', stackBytes: 1, heapBytes: 0 };
  }
  if (typeof val === 'number') {
    const sz = Number.isInteger(val) ? 4 : 8;
    return { bytes: sz, region: 'stack', stackBytes: sz, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    // Rust String: 24B stack (ptr + len + cap) + UTF-8 heap buffer
    const heap = val.length;
    return { bytes: 24 + heap, region: 'heap', stackBytes: 24, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    // Rust Vec<i32>: 24B stack header + contiguous heap buffer
    const heap = val.length * 4;
    return { bytes: 24 + heap, region: 'heap', stackBytes: 24, heapBytes: heap };
  }
  return { bytes: 8, region: 'stack', stackBytes: 8, heapBytes: 0 };
}

function estimatePhpValue(val: unknown): ValueMemoryEstimate {
  // Zend Engine 8 (64-bit): 16B zval on stack + CoW refcounted heap structures
  if (val === null || val === undefined || typeof val === 'boolean' || typeof val === 'number') {
    return { bytes: 16, region: 'stack', stackBytes: 16, heapBytes: 0 };
  }
  if (typeof val === 'string') {
    const heap = alignTo(24 + val.length + 1, 8);
    return { bytes: 16 + heap, region: 'heap', stackBytes: 16, heapBytes: heap };
  }
  if (Array.isArray(val)) {
    // Zend HashTable header (56B) + Bucket (32B) per element
    let elemHeap = 0;
    for (const item of val) {
      elemHeap += estimatePhpValue(item).heapBytes;
    }
    const heap = alignTo(56 + val.length * 32 + elemHeap, 8);
    return { bytes: 16 + heap, region: 'heap', stackBytes: 16, heapBytes: heap };
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    const heap = alignTo(64 + entries.length * 32, 8);
    return { bytes: 16 + heap, region: 'heap', stackBytes: 16, heapBytes: heap };
  }
  return { bytes: 16, region: 'stack', stackBytes: 16, heapBytes: 0 };
}

const MEMORY_PROFILES: Record<ResolvedLanguage, LanguageMemoryProfile> = {
  javascript: {
    id: 'javascript',
    modelName: 'V8 64-bit',
    supportsHeapReferences: true,
    supportsClosures: true,
    gcStrategy: 'mark-and-sweep',
    estimateValue: estimateJsValue,
  },
  typescript: {
    id: 'typescript',
    modelName: 'V8 64-bit (TS)',
    supportsHeapReferences: true,
    supportsClosures: true,
    gcStrategy: 'mark-and-sweep',
    estimateValue: estimateJsValue,
  },
  python: {
    id: 'python',
    modelName: 'CPython 64-bit',
    supportsHeapReferences: true,
    supportsClosures: true,
    gcStrategy: 'refcount-cyclic',
    estimateValue: estimatePythonValue,
  },
  php: {
    id: 'php',
    modelName: 'Zend Engine 8 (CoW)',
    supportsHeapReferences: true,
    supportsClosures: true,
    gcStrategy: 'refcount-cyclic',
    estimateValue: estimatePhpValue,
  },
  cpp: {
    id: 'cpp',
    modelName: 'C++ x86-64',
    supportsHeapReferences: false,
    supportsClosures: false,
    gcStrategy: 'none',
    estimateValue: estimateCppValue,
  },
  java: {
    id: 'java',
    modelName: 'HotSpot JVM 64-bit',
    supportsHeapReferences: true,
    supportsClosures: false,
    gcStrategy: 'mark-and-sweep',
    estimateValue: estimateJavaValue,
  },
  go: {
    id: 'go',
    modelName: 'Go Runtime 64-bit',
    supportsHeapReferences: true,
    supportsClosures: true,
    gcStrategy: 'mark-and-sweep',
    estimateValue: estimateGoValue,
  },
  rust: {
    id: 'rust',
    modelName: 'Rust x86-64',
    supportsHeapReferences: false,
    supportsClosures: false,
    gcStrategy: 'none',
    estimateValue: estimateRustValue,
  },
};

export function getMemoryProfile(language: ResolvedLanguage): LanguageMemoryProfile {
  return MEMORY_PROFILES[language] ?? MEMORY_PROFILES.javascript;
}

export function registerMemoryProfile(profile: LanguageMemoryProfile): void {
  MEMORY_PROFILES[profile.id] = profile;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export class MemoryTracker {
  private profile: LanguageMemoryProfile;
  private peakBytes = 0;
  private refIds = new WeakMap<object, string>();
  private nextRefNum = 1;

  constructor(language: ResolvedLanguage) {
    this.profile = getMemoryProfile(language);
  }

  private getRefId(obj: object): string {
    let id = this.refIds.get(obj);
    if (!id) {
      id = `#${this.nextRefNum++}`;
      this.refIds.set(obj, id);
    }
    return id;
  }

  measureScope(
    entries: Iterable<[string, unknown]>,
    snapshots: VariableSnapshot[]
  ): MemorySnapshot {
    let stackBytes = 0;
    let heapBytes = 0;

    const entryList = Array.from(entries);
    const byName = new Map<string, VariableSnapshot>();
    for (const s of snapshots) {
      byName.set(s.name, s);
    }

    // Count references to each heap object/array in the current scope
    const refCounts = new Map<object, number>();
    for (const [, val] of entryList) {
      if (typeof val === 'object' && val !== null) {
        refCounts.set(val, (refCounts.get(val) ?? 0) + 1);
      }
    }

    const seenHeapObjects = new Set<object>();

    for (const [name, val] of entryList) {
      const est = this.profile.estimateValue(val);
      stackBytes += est.stackBytes;

      const snap = byName.get(name);
      if (typeof val === 'object' && val !== null) {
        const refId = this.getRefId(val);
        const refCount = refCounts.get(val) ?? 1;
        if (!seenHeapObjects.has(val)) {
          heapBytes += est.heapBytes;
          seenHeapObjects.add(val);
        }
        if (snap) {
          snap.memoryBytes = est.bytes;
          snap.memoryRegion = est.region;
          snap.refId = refId;
          snap.refCount = refCount;
        }
      } else {
        heapBytes += est.heapBytes;
        if (snap) {
          snap.memoryBytes = est.bytes;
          snap.memoryRegion = est.region;
        }
      }
    }

    const totalBytes = stackBytes + heapBytes;
    if (totalBytes > this.peakBytes) {
      this.peakBytes = totalBytes;
    }

    return {
      totalBytes,
      stackBytes,
      heapBytes,
      peakBytes: this.peakBytes,
      modelName: this.profile.modelName,
    };
  }
}
