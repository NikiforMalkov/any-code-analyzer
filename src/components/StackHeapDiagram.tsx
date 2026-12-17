import { useMemo } from 'react';
import { Link2 } from 'lucide-react';
import type { VariableSnapshot } from '../engine/types';
import { useI18n } from '../i18n';

interface StackHeapDiagramProps {
  variables: VariableSnapshot[];
}

interface HeapBox {
  refId: string;
  value: string;
  type: string;
  refCount: number;
  changed: boolean;
}

const ROW_H = 34;
const ROW_GAP = 8;
const PAD_Y = 8;
const SVG_W = 54;

export function StackHeapDiagram({ variables }: StackHeapDiagramProps) {
  const { t } = useI18n();

  const { stackVars, heapBoxes, links } = useMemo(() => {
    const refVars = variables.filter((v) => Boolean(v.refId));
    const heapMap = new Map<string, HeapBox>();
    for (const v of refVars) {
      const id = v.refId!;
      const existing = heapMap.get(id);
      if (!existing) {
        heapMap.set(id, {
          refId: id,
          value: v.value,
          type: v.type,
          refCount: v.refCount ?? 1,
          changed: v.changed,
        });
      } else {
        existing.refCount = Math.max(existing.refCount, v.refCount ?? 1);
        if (v.changed) existing.changed = true;
      }
    }

    const heapList = Array.from(heapMap.values());
    const heapIndexById = new Map<string, number>();
    heapList.forEach((h, idx) => heapIndexById.set(h.refId, idx));

    const edgeList = refVars.map((v, sIdx) => ({
      stackIdx: sIdx,
      heapIdx: heapIndexById.get(v.refId!) ?? 0,
      shared: (heapMap.get(v.refId!)?.refCount ?? 1) > 1,
      changed: v.changed,
    }));

    return { stackVars: refVars, heapBoxes: heapList, links: edgeList };
  }, [variables]);

  if (stackVars.length === 0 || heapBoxes.length === 0) {
    return null;
  }

  const maxRows = Math.max(stackVars.length, heapBoxes.length);
  const svgHeight = PAD_Y * 2 + maxRows * ROW_H + Math.max(0, maxRows - 1) * ROW_GAP;

  const yForIndex = (idx: number) => PAD_Y + idx * (ROW_H + ROW_GAP) + ROW_H / 2;

  return (
    <div className="sh-diagram">
      <div className="sh-diagram__header">
        <Link2 size={13} />
        <span>{t.stackHeapTitle}</span>
      </div>

      <div className="sh-diagram__cols">
        <div className="sh-col-label">{t.memoryStack}</div>
        <div className="sh-col-spacer" />
        <div className="sh-col-label">{t.memoryHeap}</div>
      </div>

      <div className="sh-diagram__body">
        {/* Stack Column */}
        <div className="sh-col sh-col--stack" style={{ gap: ROW_GAP, paddingTop: PAD_Y, paddingBottom: PAD_Y }}>
          {stackVars.map((v) => {
            const isShared = (v.refCount ?? 1) > 1;
            return (
              <div
                key={v.name}
                className={`sh-node sh-node--stack ${isShared ? 'sh-node--shared' : ''} ${
                  v.changed ? 'sh-node--changed' : ''
                }`}
                style={{ height: ROW_H }}
                title={`${v.name} → ${v.refId}`}
              >
                <span className="sh-node__name">{v.name}</span>
                <span className="sh-node__ptr">{v.refId}</span>
              </div>
            );
          })}
        </div>

        {/* SVG Arrows */}
        <svg
          className="sh-arrows"
          width={SVG_W}
          height={svgHeight}
          viewBox={`0 0 ${SVG_W} ${svgHeight}`}
          aria-hidden="true"
        >
          <defs>
            <marker
              id="sh-arrow-default"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
            <marker
              id="sh-arrow-shared"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
            </marker>
          </defs>
          {links.map((link, idx) => {
            const y1 = yForIndex(link.stackIdx);
            const y2 = yForIndex(link.heapIdx);
            const c1x = SVG_W * 0.45;
            const c2x = SVG_W * 0.55;
            const d = `M 2 ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${SVG_W - 4} ${y2}`;
            const stroke = link.shared ? '#f59e0b' : '#38bdf8';
            return (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={link.shared ? 2 : 1.6}
                strokeOpacity={0.9}
                markerEnd={link.shared ? 'url(#sh-arrow-shared)' : 'url(#sh-arrow-default)'}
              />
            );
          })}
        </svg>

        {/* Heap Column */}
        <div className="sh-col sh-col--heap" style={{ gap: ROW_GAP, paddingTop: PAD_Y, paddingBottom: PAD_Y }}>
          {heapBoxes.map((h) => {
            const isShared = h.refCount > 1;
            return (
              <div
                key={h.refId}
                className={`sh-node sh-node--heap ${isShared ? 'sh-node--shared' : ''} ${
                  h.changed ? 'sh-node--changed' : ''
                }`}
                style={{ height: ROW_H }}
                title={`${h.refId} (${h.type}): ${h.value}`}
              >
                <span className="sh-node__id">{h.refId}</span>
                <span className="sh-node__val">{h.value}</span>
                {isShared && <span className="sh-node__refs">×{h.refCount}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
