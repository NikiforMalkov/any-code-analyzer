export type RacePresetId = 'bubble-vs-quick' | 'selection-vs-insertion' | 'linear-vs-binary';

export interface RaceFrame {
  array: number[];
  highlightA: number[]; // indices being compared / scanned
  highlightB: number[]; // indices being swapped / pivot / target range
  sorted: number[];     // finalized / found indices
  comparisons: number;
  swaps: number;
  note: string;
}

export interface RaceAlgorithmTrace {
  id: string;
  name: string;
  complexity: string;
  color: string;
  frames: RaceFrame[];
}

export interface RacePreset {
  id: RacePresetId;
  kind: 'sort' | 'search';
  label: { ru: string; en: string };
  leftName: string;
  leftComplexity: string;
  rightName: string;
  rightComplexity: string;
}

export const RACE_PRESETS: RacePreset[] = [
  {
    id: 'bubble-vs-quick',
    kind: 'sort',
    label: { ru: 'Bubble Sort vs Quick Sort', en: 'Bubble Sort vs Quick Sort' },
    leftName: 'Bubble Sort',
    leftComplexity: 'O(n²)',
    rightName: 'Quick Sort',
    rightComplexity: 'O(n log n)',
  },
  {
    id: 'selection-vs-insertion',
    kind: 'sort',
    label: { ru: 'Selection vs Insertion Sort', en: 'Selection vs Insertion Sort' },
    leftName: 'Selection Sort',
    leftComplexity: 'O(n²)',
    rightName: 'Insertion Sort',
    rightComplexity: 'O(n²)',
  },
  {
    id: 'linear-vs-binary',
    kind: 'search',
    label: { ru: 'Linear vs Binary Search', en: 'Linear vs Binary Search' },
    leftName: 'Linear Search',
    leftComplexity: 'O(n)',
    rightName: 'Binary Search',
    rightComplexity: 'O(log n)',
  },
];

export function generateRaceInput(
  kind: 'sort' | 'search',
  size: number
): { array: number[]; target: number } {
  if (kind === 'search') {
    const set = new Set<number>();
    const maxVal = Math.max(40, size * 4);
    while (set.size < size) {
      set.add(Math.floor(Math.random() * maxVal) + 1);
    }
    const array = Array.from(set).sort((a, b) => a - b);
    // Pick a target usually in the upper half so Linear vs Binary contrast is dramatic
    const idx = Math.floor(size * 0.55 + Math.random() * (size * 0.45));
    const target = array[Math.min(size - 1, idx)];
    return { array, target };
  }

  const array = Array.from({ length: size }, () => Math.floor(Math.random() * 90) + 10);
  return { array, target: 0 };
}

function traceBubbleSort(input: number[]): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  const sorted: number[] = [];
  let comparisons = 0;
  let swaps = 0;

  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [], comparisons, swaps, note: 'Start' });

  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      comparisons++;
      frames.push({
        array: [...arr],
        highlightA: [j, j + 1],
        highlightB: [],
        sorted: [...sorted],
        comparisons,
        swaps,
        note: `Compare arr[${j}]=${arr[j]} vs arr[${j + 1}]=${arr[j + 1]}`,
      });
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swaps++;
        frames.push({
          array: [...arr],
          highlightA: [],
          highlightB: [j, j + 1],
          sorted: [...sorted],
          comparisons,
          swaps,
          note: `Swap arr[${j}] ↔ arr[${j + 1}]`,
        });
      }
    }
    sorted.push(arr.length - 1 - i);
  }
  sorted.push(0);
  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [...sorted], comparisons, swaps, note: 'Done!' });
  return frames;
}

function traceQuickSort(input: number[]): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  const sortedSet = new Set<number>();
  let comparisons = 0;
  let swaps = 0;

  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [], comparisons, swaps, note: 'Start' });

  function partition(low: number, high: number): number {
    const pivot = arr[high];
    let i = low - 1;
    for (let j = low; j < high; j++) {
      comparisons++;
      frames.push({
        array: [...arr],
        highlightA: [j, high],
        highlightB: i >= low ? [i] : [],
        sorted: Array.from(sortedSet),
        comparisons,
        swaps,
        note: `Compare arr[${j}]=${arr[j]} ≤ pivot(${pivot})`,
      });
      if (arr[j] <= pivot) {
        i++;
        if (i !== j) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          swaps++;
          frames.push({
            array: [...arr],
            highlightA: [high],
            highlightB: [i, j],
            sorted: Array.from(sortedSet),
            comparisons,
            swaps,
            note: `Swap arr[${i}] ↔ arr[${j}]`,
          });
        }
      }
    }
    if (i + 1 !== high) {
      [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
      swaps++;
    }
    sortedSet.add(i + 1);
    frames.push({
      array: [...arr],
      highlightA: [],
      highlightB: [i + 1],
      sorted: Array.from(sortedSet),
      comparisons,
      swaps,
      note: `Pivot ${pivot} placed at [${i + 1}]`,
    });
    return i + 1;
  }

  function qs(low: number, high: number) {
    if (low < high) {
      const p = partition(low, high);
      qs(low, p - 1);
      qs(p + 1, high);
    } else if (low === high) {
      sortedSet.add(low);
    }
  }

  qs(0, arr.length - 1);
  frames.push({
    array: [...arr],
    highlightA: [],
    highlightB: [],
    sorted: arr.map((_, i) => i),
    comparisons,
    swaps,
    note: 'Done!',
  });
  return frames;
}

function traceSelectionSort(input: number[]): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  const sorted: number[] = [];
  let comparisons = 0;
  let swaps = 0;

  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [], comparisons, swaps, note: 'Start' });

  for (let i = 0; i < arr.length - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) {
      comparisons++;
      frames.push({
        array: [...arr],
        highlightA: [j, minIdx],
        highlightB: [],
        sorted: [...sorted],
        comparisons,
        swaps,
        note: `Check arr[${j}]=${arr[j]} < min(${arr[minIdx]})`,
      });
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    if (minIdx !== i) {
      [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
      swaps++;
      frames.push({
        array: [...arr],
        highlightA: [],
        highlightB: [i, minIdx],
        sorted: [...sorted],
        comparisons,
        swaps,
        note: `Swap arr[${i}] ↔ arr[${minIdx}]`,
      });
    }
    sorted.push(i);
  }
  sorted.push(arr.length - 1);
  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [...sorted], comparisons, swaps, note: 'Done!' });
  return frames;
}

function traceInsertionSort(input: number[]): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  let comparisons = 0;
  let swaps = 0;

  frames.push({ array: [...arr], highlightA: [], highlightB: [], sorted: [0], comparisons, swaps, note: 'Start' });

  for (let i = 1; i < arr.length; i++) {
    let j = i;
    while (j > 0) {
      comparisons++;
      frames.push({
        array: [...arr],
        highlightA: [j - 1, j],
        highlightB: [],
        sorted: Array.from({ length: i }, (_, k) => k),
        comparisons,
        swaps,
        note: `Compare arr[${j - 1}]=${arr[j - 1]} > arr[${j}]=${arr[j]}`,
      });
      if (arr[j - 1] > arr[j]) {
        [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
        swaps++;
        frames.push({
          array: [...arr],
          highlightA: [],
          highlightB: [j - 1, j],
          sorted: Array.from({ length: i }, (_, k) => k),
          comparisons,
          swaps,
          note: `Shift arr[${j - 1}] ↔ arr[${j}]`,
        });
        j--;
      } else {
        break;
      }
    }
  }
  frames.push({
    array: [...arr],
    highlightA: [],
    highlightB: [],
    sorted: arr.map((_, i) => i),
    comparisons,
    swaps,
    note: 'Done!',
  });
  return frames;
}

function traceLinearSearch(input: number[], target: number): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  let comparisons = 0;

  frames.push({ array: arr, highlightA: [], highlightB: [], sorted: [], comparisons, swaps: 0, note: `Target = ${target}` });

  for (let i = 0; i < arr.length; i++) {
    comparisons++;
    if (arr[i] === target) {
      frames.push({
        array: arr,
        highlightA: [],
        highlightB: [],
        sorted: [i],
        comparisons,
        swaps: 0,
        note: `Found ${target} at index ${i}!`,
      });
      return frames;
    }
    frames.push({
      array: arr,
      highlightA: [i],
      highlightB: [],
      sorted: [],
      comparisons,
      swaps: 0,
      note: `arr[${i}]=${arr[i]} ≠ ${target}`,
    });
  }
  frames.push({ array: arr, highlightA: [], highlightB: [], sorted: [], comparisons, swaps: 0, note: 'Not found' });
  return frames;
}

function traceBinarySearch(input: number[], target: number): RaceFrame[] {
  const arr = [...input];
  const frames: RaceFrame[] = [];
  let left = 0;
  let right = arr.length - 1;
  let comparisons = 0;

  frames.push({ array: arr, highlightA: [], highlightB: [left, right], sorted: [], comparisons, swaps: 0, note: `Target = ${target}` });

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    comparisons++;
    if (arr[mid] === target) {
      frames.push({
        array: arr,
        highlightA: [],
        highlightB: [],
        sorted: [mid],
        comparisons,
        swaps: 0,
        note: `Found ${target} at mid=${mid}!`,
      });
      return frames;
    }
    frames.push({
      array: arr,
      highlightA: [mid],
      highlightB: [left, right],
      sorted: [],
      comparisons,
      swaps: 0,
      note: `mid=${mid} (${arr[mid]}) ${arr[mid] < target ? '<' : '>'} ${target}`,
    });
    if (arr[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  frames.push({ array: arr, highlightA: [], highlightB: [], sorted: [], comparisons, swaps: 0, note: 'Not found' });
  return frames;
}

export function buildRace(
  presetId: RacePresetId,
  input: number[],
  target: number
): [RaceAlgorithmTrace, RaceAlgorithmTrace] {
  const preset = RACE_PRESETS.find((p) => p.id === presetId) ?? RACE_PRESETS[0];

  if (presetId === 'selection-vs-insertion') {
    return [
      { id: 'selection', name: preset.leftName, complexity: preset.leftComplexity, color: '#f59e0b', frames: traceSelectionSort(input) },
      { id: 'insertion', name: preset.rightName, complexity: preset.rightComplexity, color: '#38bdf8', frames: traceInsertionSort(input) },
    ];
  }

  if (presetId === 'linear-vs-binary') {
    return [
      { id: 'linear', name: preset.leftName, complexity: preset.leftComplexity, color: '#f97316', frames: traceLinearSearch(input, target) },
      { id: 'binary', name: preset.rightName, complexity: preset.rightComplexity, color: '#22c55e', frames: traceBinarySearch(input, target) },
    ];
  }

  return [
    { id: 'bubble', name: preset.leftName, complexity: preset.leftComplexity, color: '#f43f5e', frames: traceBubbleSort(input) },
    { id: 'quick', name: preset.rightName, complexity: preset.rightComplexity, color: '#38bdf8', frames: traceQuickSort(input) },
  ];
}
