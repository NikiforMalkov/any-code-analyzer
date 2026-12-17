export type SupportedLanguage =
  | 'auto'
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'php'
  | 'cpp'
  | 'java'
  | 'go'
  | 'rust';

export type ResolvedLanguage = Exclude<SupportedLanguage, 'auto'>;

export type ComplexityClass =
  | 'O(1)'
  | 'O(log n)'
  | 'O(n)'
  | 'O(n log n)'
  | 'O(n²)'
  | 'O(n³)'
  | 'O(2ⁿ)';

export interface ComplexityHotspot {
  line: number;
  complexity: ComplexityClass;
  label: string;
}

export interface ComplexityInfo {
  time: ComplexityClass;
  space: ComplexityClass;
  reason: string;
  hotspots: ComplexityHotspot[];
}

export type GraphNodeKind =
  | 'start'
  | 'end'
  | 'statement'
  | 'condition'
  | 'loop'
  | 'function'
  | 'call'
  | 'return';

export interface CFGNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  code: string;
  line: number;
  endLine?: number;
  complexity: ComplexityClass;
  executionCount: number;
  functionId?: string;
  childCount?: number;
}

export interface CFGEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  kind?: 'normal' | 'true' | 'false' | 'loop-back' | 'call';
}

export type MemoryRegion = 'stack' | 'heap';

export type GcStrategy = 'mark-and-sweep' | 'refcount-cyclic' | 'none';

export interface ScopeFrameSnapshot {
  id: string;
  label: string;
  kind: 'global' | 'function' | 'closure';
  variables: { name: string; value: string; refId?: string }[];
  retainedBy?: string;
}

export interface VariableSnapshot {
  name: string;
  value: string;
  type: string;
  changed: boolean;
  previousValue?: string;
  isNew?: boolean;
  memoryBytes?: number;
  memoryRegion?: MemoryRegion;
  arrayItems?: string[];
  previousArrayItems?: string[];
  objectEntries?: { key: string; value: string }[];
  previousObjectEntries?: { key: string; value: string }[];
  refId?: string;
  refCount?: number;
  cowSeparated?: boolean;
}

export interface MemorySnapshot {
  totalBytes: number;
  stackBytes: number;
  heapBytes: number;
  peakBytes: number;
  modelName: string;
}

export interface ExecutionStep {
  stepIndex: number;
  nodeId: string;
  line: number;
  description: string;
  variables: VariableSnapshot[];
  consoleOutput: string[];
  activeEdgeId?: string;
  complexityAtStep: ComplexityClass;
  memory?: MemorySnapshot;
  scopes?: ScopeFrameSnapshot[];
}

export interface AnalysisResult {
  language: ResolvedLanguage;
  nodes: CFGNode[];
  edges: CFGEdge[];
  steps: ExecutionStep[];
  complexity: ComplexityInfo;
  mode: 'real-js' | 'universal-sim';
  error?: string;
}
