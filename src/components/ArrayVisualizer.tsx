import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Braces,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Link2,
  Sparkles,
} from 'lucide-react';
import type { ExecutionStep, VariableSnapshot } from '../engine/types';
import { useI18n } from '../i18n';

interface ArrayVisualizerProps {
  steps: ExecutionStep[];
  currentStepIndex: number;
}

interface ArrayMovement {
  from: number;
  to: number;
  kind: 'swap' | 'copy' | 'temp-swap';
  value: string;
}

interface ArrayAnalysis {
  variable: VariableSnapshot;
  items: string[];
  prevItems?: string[];
  changedIndices: Set<number>;
  movements: ArrayMovement[];
  addedIndices: Set<number>;
  removedCount: number;
  numericValues: number[] | null;
  minNum: number;
  maxNum: number;
  operationLabel?: string;
  operationKind?: 'swap' | 'copy' | 'write' | 'push' | 'pop';
}

const INDEX_POINTER_NAMES = new Set([
  'i',
  'j',
  'k',
  'l',
  'r',
  'p',
  'q',
  'left',
  'right',
  'low',
  'high',
  'mid',
  'pivot',
  'minidx',
  'maxidx',
  'min_idx',
  'max_idx',
  'start',
  'end',
  'idx',
  'index',
  'pos',
]);

const TEMP_VAR_NAMES = new Set(['temp', 'tmp', 'key', 'val', 'swap', 'cur', 'current']);

function getPointerColor(name: string): { bg: string; border: string; text: string } {
  const lower = name.toLowerCase();
  if (lower === 'i' || lower === 'left' || lower === 'low' || lower === 'start' || lower === 'l') {
    return { bg: 'rgba(56, 189, 248, 0.2)', border: 'rgba(56, 189, 248, 0.6)', text: '#7dd3fc' };
  }
  if (lower === 'j' || lower === 'right' || lower === 'high' || lower === 'end' || lower === 'r') {
    return { bg: 'rgba(244, 114, 182, 0.2)', border: 'rgba(244, 114, 182, 0.6)', text: '#f9a8d4' };
  }
  if (lower === 'mid' || lower === 'pivot' || lower === 'k') {
    return { bg: 'rgba(251, 191, 36, 0.2)', border: 'rgba(251, 191, 36, 0.6)', text: '#fcd34d' };
  }
  return { bg: 'rgba(167, 139, 250, 0.2)', border: 'rgba(167, 139, 250, 0.6)', text: '#c4b5fd' };
}

function analyzeArrayStep(
  variable: VariableSnapshot,
  steps: ExecutionStep[],
  currentStepIndex: number
): ArrayAnalysis {
  const items = variable.arrayItems ?? [];
  const prevItems = variable.previousArrayItems;
  const changedIndices = new Set<number>();
  const addedIndices = new Set<number>();
  const movements: ArrayMovement[] = [];
  let removedCount = 0;

  if (prevItems) {
    const minLen = Math.min(items.length, prevItems.length);
    for (let idx = 0; idx < minLen; idx++) {
      if (items[idx] !== prevItems[idx]) {
        changedIndices.add(idx);
      }
    }
    if (items.length > prevItems.length) {
      for (let idx = prevItems.length; idx < items.length; idx++) {
        addedIndices.add(idx);
      }
    } else if (items.length < prevItems.length) {
      removedCount = prevItems.length - items.length;
    }

    const changedList = Array.from(changedIndices);

    // 1. Direct simultaneous swap (e.g., [arr[a], arr[b]] = [arr[b], arr[a]])
    if (
      changedList.length === 2 &&
      items[changedList[0]] === prevItems[changedList[1]] &&
      items[changedList[1]] === prevItems[changedList[0]]
    ) {
      const [a, b] = changedList;
      movements.push({
        from: a,
        to: b,
        kind: 'swap',
        value: `${items[b]} ⇄ ${items[a]}`,
      });
    } else if (changedList.length >= 1) {
      for (const toIdx of changedList) {
        const newVal = items[toIdx];

        // 2. Check if this completes a 3-step temp swap:
        //    Look back 1..3 steps for an index `originIdx !== toIdx` whose value WAS `newVal`
        //    and got overwritten on a recent step.
        let foundTempSwap = false;
        for (let back = 1; back <= 3 && currentStepIndex - back >= 0; back++) {
          const pastStep = steps[currentStepIndex - back];
          const pastVar = pastStep?.variables.find((v) => v.name === variable.name);
          const pastArr = pastVar?.arrayItems;
          const pastPrev = pastVar?.previousArrayItems;
          if (!pastArr || !pastPrev) continue;

          for (let originIdx = 0; originIdx < pastPrev.length; originIdx++) {
            if (
              originIdx !== toIdx &&
              pastPrev[originIdx] === newVal &&
              pastArr[originIdx] !== pastPrev[originIdx]
            ) {
              movements.push({
                from: originIdx,
                to: toIdx,
                kind: 'temp-swap',
                value: newVal,
              });
              foundTempSwap = true;
              break;
            }
          }
          if (foundTempSwap) break;
        }

        if (foundTempSwap) continue;

        // 3. Direct copy / shift from another index in previous step (e.g., arr[j] = arr[j + 1])
        //    Prefer the closest index to `toIdx`
        let bestFrom = -1;
        let bestDist = Infinity;
        for (let fromIdx = 0; fromIdx < prevItems.length; fromIdx++) {
          if (fromIdx !== toIdx && prevItems[fromIdx] === newVal) {
            const dist = Math.abs(fromIdx - toIdx);
            if (dist < bestDist) {
              bestDist = dist;
              bestFrom = fromIdx;
            }
          }
        }
        if (bestFrom !== -1) {
          movements.push({
            from: bestFrom,
            to: toIdx,
            kind: 'copy',
            value: newVal,
          });
        }
      }
    }
  }

  // Determine numeric values for bar chart mode
  let numericValues: number[] | null = null;
  let minNum = 0;
  let maxNum = 1;
  if (items.length > 0) {
    const parsed = items.map((s) => Number(s));
    if (parsed.every((n) => Number.isFinite(n))) {
      numericValues = parsed;
      minNum = Math.min(...parsed);
      maxNum = Math.max(...parsed);
    }
  }

  // Build concise operation badge label
  let operationLabel: string | undefined;
  let operationKind: ArrayAnalysis['operationKind'];
  if (movements.length > 0) {
    const first = movements[0];
    if (first.kind === 'swap' || first.kind === 'temp-swap') {
      operationLabel = `SWAP [${first.from}] ⇄ [${first.to}]`;
      operationKind = 'swap';
    } else {
      operationLabel = `[${first.from}] → [${first.to}] (${first.value})`;
      operationKind = 'copy';
    }
  } else if (addedIndices.size > 0) {
    const addedIdx = Array.from(addedIndices)[0];
    operationLabel = `+ [${addedIdx}] = ${items[addedIdx]}`;
    operationKind = 'push';
  } else if (removedCount > 0) {
    operationLabel = `− ${removedCount}`;
    operationKind = 'pop';
  } else if (changedIndices.size > 0) {
    const idx = Array.from(changedIndices)[0];
    operationLabel = `[${idx}] = ${items[idx]}`;
    operationKind = 'write';
  }

  return {
    variable,
    items,
    prevItems,
    changedIndices,
    movements,
    addedIndices,
    removedCount,
    numericValues,
    minNum,
    maxNum,
    operationLabel,
    operationKind,
  };
}

const REF_PALETTE = [
  { bg: 'rgba(56, 189, 248, 0.16)', border: 'rgba(56, 189, 248, 0.5)', text: '#7dd3fc' },
  { bg: 'rgba(167, 139, 250, 0.16)', border: 'rgba(167, 139, 250, 0.5)', text: '#c4b5fd' },
  { bg: 'rgba(52, 211, 153, 0.16)', border: 'rgba(52, 211, 153, 0.5)', text: '#6ee7b7' },
  { bg: 'rgba(251, 191, 36, 0.16)', border: 'rgba(251, 191, 36, 0.5)', text: '#fcd34d' },
  { bg: 'rgba(244, 114, 182, 0.16)', border: 'rgba(244, 114, 182, 0.5)', text: '#f9a8d4' },
];

function getRefColor(refId?: string) {
  if (!refId) return REF_PALETTE[0];
  const num = parseInt(refId.replace('#', ''), 10) || 1;
  return REF_PALETTE[(num - 1) % REF_PALETTE.length];
}

export function ArrayVisualizer({ steps, currentStepIndex }: ArrayVisualizerProps) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);

  const step = steps[currentStepIndex];

  const { arrays, objects, pointers, tempVars } = useMemo(() => {
    if (!step) {
      return {
        arrays: [] as ArrayAnalysis[],
        objects: [] as VariableSnapshot[],
        pointers: new Map<number, { name: string; color: ReturnType<typeof getPointerColor> }[]>(),
        tempVars: [] as VariableSnapshot[],
      };
    }

    const arrayVars = step.variables.filter((v) => Array.isArray(v.arrayItems));
    const objectVars = step.variables.filter((v) => Array.isArray(v.objectEntries));
    const analyses = arrayVars.map((v) => analyzeArrayStep(v, steps, currentStepIndex));

    const maxLen = analyses.reduce((m, a) => Math.max(m, a.items.length), 0);
    const ptrMap = new Map<number, { name: string; color: ReturnType<typeof getPointerColor> }[]>();
    const temps: VariableSnapshot[] = [];

    for (const v of step.variables) {
      if (Array.isArray(v.arrayItems) || Array.isArray(v.objectEntries)) continue;
      const lower = v.name.toLowerCase();
      if (INDEX_POINTER_NAMES.has(lower)) {
        const num = Number(v.value);
        if (Number.isInteger(num) && num >= 0 && num < maxLen) {
          const list = ptrMap.get(num) ?? [];
          list.push({ name: v.name, color: getPointerColor(v.name) });
          ptrMap.set(num, list);
        }
      } else if (TEMP_VAR_NAMES.has(lower)) {
        temps.push(v);
      }
    }

    return { arrays: analyses, objects: objectVars, pointers: ptrMap, tempVars: temps };
  }, [step, steps, currentStepIndex]);

  const totalCount = arrays.length + objects.length;
  if (totalCount === 0) {
    return null;
  }

  return (
    <div className={`array-viz-panel ${collapsed ? 'array-viz-panel--collapsed' : ''}`}>
      <div className="array-viz-header" onClick={() => setCollapsed((c) => !c)}>
        <div className="array-viz-header__left">
          <Layers size={13} className="array-viz-header__icon" />
          <span className="array-viz-header__title">{t.arrayVisualizerTitle}</span>
          <span className="array-viz-header__count">{totalCount}</span>
          {tempVars.map((tv) => (
            <span
              key={tv.name}
              className={`array-temp-pill ${tv.changed ? 'array-temp-pill--active' : ''}`}
            >
              {tv.name} = {tv.value}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="array-viz-toggle"
          aria-label={collapsed ? t.arrayVisualizerExpand : t.arrayVisualizerCollapse}
        >
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {!collapsed && (
        <div className="array-viz-body">
          {arrays.map((arr) => {
            const count = arr.items.length;
            const cellWidth = count > 12 ? 44 : count > 8 ? 52 : 62;
            const gap = 8;
            const totalWidth = Math.max(count * cellWidth + Math.max(0, count - 1) * gap, 120);
            const hasArcs = arr.movements.length > 0;
            const svgHeight = hasArcs ? 44 : 0;

            return (
              <div key={arr.variable.name} className="array-track">
                <div className="array-track__meta">
                  <span className="array-track__name">{arr.variable.name}</span>
                  <span className="array-track__len">[{count}]</span>
                  {arr.variable.refId && (
                    <span
                      className="heap-ref-pill"
                      style={{
                        background: getRefColor(arr.variable.refId).bg,
                        borderColor: getRefColor(arr.variable.refId).border,
                        color: getRefColor(arr.variable.refId).text,
                      }}
                    >
                      <Link2 size={10} />
                      <span>
                        {arr.variable.refId}
                        {arr.variable.refCount && arr.variable.refCount > 1
                          ? ` · refcount ${arr.variable.refCount}`
                          : ''}
                      </span>
                    </span>
                  )}
                  {arr.variable.cowSeparated && (
                    <span className="array-cow-badge">
                      <Copy size={10} />
                      <span>CoW SPLIT</span>
                    </span>
                  )}
                  {arr.operationLabel && (
                    <span className={`array-op-badge array-op-badge--${arr.operationKind ?? 'write'}`}>
                      {arr.operationKind === 'swap' ? (
                        <ArrowLeftRight size={11} />
                      ) : arr.operationKind === 'copy' ? (
                        <ArrowRight size={11} />
                      ) : (
                        <Sparkles size={11} />
                      )}
                      <span>{arr.operationLabel}</span>
                    </span>
                  )}
                </div>

                <div className="array-stage-scroll">
                  <div className="array-stage" style={{ width: totalWidth }}>
                    {/* Curved SVG Movement Arcs */}
                    {hasArcs && (
                      <svg
                        className="array-arcs-svg"
                        width={totalWidth}
                        height={svgHeight}
                        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
                      >
                        <defs>
                          <marker
                            id={`arrow-copy-${arr.variable.name}`}
                            markerWidth="7"
                            markerHeight="7"
                            refX="5"
                            refY="3.5"
                            orient="auto"
                          >
                            <path d="M0,0.5 L6,3.5 L0,6.5 Z" fill="#38bdf8" />
                          </marker>
                          <marker
                            id={`arrow-swap-${arr.variable.name}`}
                            markerWidth="7"
                            markerHeight="7"
                            refX="5"
                            refY="3.5"
                            orient="auto"
                          >
                            <path d="M0,0.5 L6,3.5 L0,6.5 Z" fill="#fbbf24" />
                          </marker>
                          <marker
                            id={`arrow-swap-start-${arr.variable.name}`}
                            markerWidth="7"
                            markerHeight="7"
                            refX="2"
                            refY="3.5"
                            orient="auto"
                          >
                            <path d="M6,0.5 L0,3.5 L6,6.5 Z" fill="#fbbf24" />
                          </marker>
                        </defs>
                        {arr.movements.map((m, idx) => {
                          const x1 = m.from * (cellWidth + gap) + cellWidth / 2;
                          const x2 = m.to * (cellWidth + gap) + cellWidth / 2;
                          const midX = (x1 + x2) / 2;
                          const span = Math.abs(m.to - m.from);
                          const archY = Math.max(5, svgHeight - 16 - Math.min(span * 7, 22));
                          const isSwap = m.kind === 'swap' || m.kind === 'temp-swap';
                          const stroke = isSwap ? '#fbbf24' : '#38bdf8';

                          return (
                            <g key={`${m.from}-${m.to}-${idx}`} className="array-arc-group">
                              <path
                                d={`M ${x1} ${svgHeight - 3} Q ${midX} ${archY} ${x2} ${svgHeight - 3}`}
                                fill="none"
                                stroke={stroke}
                                strokeWidth={2.2}
                                strokeLinecap="round"
                                className="array-arc-path"
                                markerEnd={`url(#arrow-${isSwap ? 'swap' : 'copy'}-${arr.variable.name})`}
                                markerStart={
                                  m.kind === 'swap'
                                    ? `url(#arrow-swap-start-${arr.variable.name})`
                                    : undefined
                                }
                              />
                              <circle cx={x1} cy={svgHeight - 3} r={3} fill={stroke} />
                            </g>
                          );
                        })}
                      </svg>
                    )}

                    {/* Cells + Optional Numeric Bars */}
                    <div className="array-cells" style={{ gap }}>
                      {arr.items.map((item, idx) => {
                        const isChanged = arr.changedIndices.has(idx);
                        const isAdded = arr.addedIndices.has(idx);
                        const isSource = arr.movements.some((m) => m.from === idx);
                        const isSwapTarget = arr.movements.some(
                          (m) => (m.kind === 'swap' || m.kind === 'temp-swap') && (m.to === idx || m.from === idx)
                        );
                        const cellPointers = pointers.get(idx) ?? [];
                        const prevVal = arr.prevItems?.[idx];

                        let barHeightPct = 0;
                        if (arr.numericValues) {
                          const val = arr.numericValues[idx];
                          const range = arr.maxNum - arr.minNum;
                          barHeightPct =
                            range === 0 ? 60 : Math.round(((val - arr.minNum) / range) * 78 + 22);
                        }

                        const stateClass = isSwapTarget
                          ? 'array-cell--swap'
                          : isChanged
                          ? 'array-cell--changed'
                          : isAdded
                          ? 'array-cell--added'
                          : isSource
                          ? 'array-cell--source'
                          : '';

                        return (
                          <div
                            key={idx}
                            className={`array-cell-col ${stateClass}`}
                            style={{ width: cellWidth }}
                          >
                            {arr.numericValues && (
                              <div className="array-bar-track">
                                <div
                                  className="array-bar-fill"
                                  style={{ height: `${barHeightPct}%` }}
                                />
                              </div>
                            )}

                            <div className="array-cell-box">
                              {isChanged && prevVal !== undefined && (
                                <span className="array-cell-prev">{prevVal}</span>
                              )}
                              <span className="array-cell-val">{item}</span>
                            </div>

                            <span className="array-cell-idx">[{idx}]</span>

                            {cellPointers.length > 0 && (
                              <div className="array-cell-ptrs">
                                {cellPointers.map((ptr) => (
                                  <span
                                    key={ptr.name}
                                    className="array-ptr-pill"
                                    style={{
                                      background: ptr.color.bg,
                                      borderColor: ptr.color.border,
                                      color: ptr.color.text,
                                    }}
                                  >
                                    {ptr.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* JS Objects & Shared References */}
          {objects.length > 0 && (
            <div className="object-cards-row">
              {objects.map((objVar) => {
                const refColor = getRefColor(objVar.refId);
                const prevMap = new Map(
                  (objVar.previousObjectEntries ?? []).map((e) => [e.key, e.value])
                );
                return (
                  <div
                    key={objVar.name}
                    className={`object-card ${objVar.changed ? 'object-card--changed' : ''}`}
                    style={{ borderColor: refColor.border }}
                  >
                    <div className="object-card__header">
                      <div className="object-card__title">
                        <Braces size={12} style={{ color: refColor.text }} />
                        <span className="object-card__name">{objVar.name}</span>
                      </div>
                      {objVar.refId && (
                        <span
                          className="heap-ref-pill"
                          style={{
                            background: refColor.bg,
                            borderColor: refColor.border,
                            color: refColor.text,
                          }}
                        >
                          <Link2 size={10} />
                          <span>
                            {objVar.refId}
                            {objVar.refCount && objVar.refCount > 1
                              ? ` · ×${objVar.refCount}`
                              : ''}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="object-card__props">
                      {(objVar.objectEntries ?? []).map((entry) => {
                        const prevVal = prevMap.get(entry.key);
                        const propChanged = prevVal !== undefined && prevVal !== entry.value;
                        return (
                          <div
                            key={entry.key}
                            className={`object-prop-row ${propChanged ? 'object-prop-row--changed' : ''}`}
                          >
                            <span className="object-prop-key">{entry.key}</span>
                            <span className="object-prop-val">
                              {propChanged && (
                                <>
                                  <span className="object-prop-prev">{prevVal}</span>
                                  <ArrowRight size={10} className="object-prop-arrow" />
                                </>
                              )}
                              <span>{entry.value}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
