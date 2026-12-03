import { useMemo, useState, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import {
  Play,
  Flag,
  Repeat,
  GitBranch,
  CornerDownLeft,
  Terminal,
  Code2,
  FunctionSquare,
  ChevronDown,
  ChevronRight,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { getComplexityColor } from '../engine/complexityAnalyzer';
import type { CFGEdge, CFGNode, GraphNodeKind } from '../engine/types';
import { useI18n } from '../i18n';

interface FlowNodeData extends Record<string, unknown> {
  cfgNode: CFGNode;
  isActive: boolean;
  isVisited: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: (fnId: string) => void;
}

const NODE_WIDTH = 250;
const NODE_HEIGHT = 74;

function getKindIcon(kind: GraphNodeKind) {
  switch (kind) {
    case 'start':
      return <Play size={14} />;
    case 'end':
      return <Flag size={14} />;
    case 'loop':
      return <Repeat size={14} />;
    case 'condition':
      return <GitBranch size={14} />;
    case 'return':
      return <CornerDownLeft size={14} />;
    case 'call':
      return <Terminal size={14} />;
    case 'function':
      return <FunctionSquare size={14} />;
    default:
      return <Code2 size={14} />;
  }
}

function CFGNodeComponent({ data }: NodeProps<Node<FlowNodeData>>) {
  const { t } = useI18n();
  const { cfgNode, isActive, isVisited, isCollapsed, onToggleCollapse } = data;
  const compColor = getComplexityColor(cfgNode.complexity);
  const isFunction = cfgNode.kind === 'function';
  const hasChildren = isFunction && (cfgNode.childCount ?? 0) > 0;

  const kindAccent =
    cfgNode.kind === 'start'
      ? '#10b981'
      : cfgNode.kind === 'end'
        ? '#ef4444'
        : cfgNode.kind === 'loop'
          ? '#f59e0b'
          : cfgNode.kind === 'condition'
            ? '#a855f7'
            : cfgNode.kind === 'function'
              ? '#06b6d4'
              : '#60a5fa';

  return (
    <div
      className={`cfg-node ${isFunction ? 'cfg-node--function' : ''} ${
        isCollapsed ? 'cfg-node--collapsed' : ''
      } ${isActive ? 'cfg-node--active' : ''} ${
        isVisited && !isActive ? 'cfg-node--visited' : ''
      }`}
      style={{
        borderColor: isActive
          ? '#38bdf8'
          : isFunction
            ? '#06b6d4'
            : isVisited
              ? kindAccent
              : 'rgba(148, 163, 184, 0.25)',
      }}
    >
      <Handle type="target" position={Position.Top} className="cfg-handle" />
      <div className="cfg-node__header">
        <span className="cfg-node__kind" style={{ color: kindAccent }}>
          {hasChildren && onToggleCollapse ? (
            <button
              type="button"
              className="cfg-node__toggle"
              title={isCollapsed ? t.expandFunction : t.collapseFunction}
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(cfgNode.id);
              }}
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            getKindIcon(cfgNode.kind)
          )}
          <span className="cfg-node__line">L{cfgNode.line}</span>
        </span>
        <div className="cfg-node__badges">
          {cfgNode.executionCount > 0 && (
            <span className="cfg-node__hits" title={t.executionCountTitle}>
              ×{cfgNode.executionCount}
            </span>
          )}
          <span
            className="cfg-node__complexity"
            title={
              isFunction
                ? t.fnComplexityTitle(cfgNode.complexity)
                : t.nodeComplexityTitle(cfgNode.complexity)
            }
            style={{
              background: compColor.bg,
              color: compColor.text,
              borderColor: compColor.border,
            }}
          >
            {cfgNode.complexity}
          </span>
        </div>
      </div>
      <div className="cfg-node__label" title={cfgNode.code}>
        {cfgNode.label}
      </div>
      {isCollapsed && hasChildren && (
        <div className="cfg-node__collapsed-meta">
          <span>{t.collapsedMeta(cfgNode.childCount ?? 0)}</span>
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className="cfg-handle" />
    </div>
  );
}

const nodeTypes = { cfgNode: CFGNodeComponent };

interface ExecutionGraphProps {
  nodes: CFGNode[];
  edges: CFGEdge[];
  activeNodeId?: string;
  visitedNodeIds: Set<string>;
  onSelectNodeLine?: (line: number) => void;
}

export function ExecutionGraph({
  nodes,
  edges,
  activeNodeId,
  visitedNodeIds,
  onSelectNodeLine,
}: ExecutionGraphProps) {
  const { t } = useI18n();
  // Functions are collapsed by default; track only explicitly expanded function IDs
  const [expandedFnIds, setExpandedFnIds] = useState<Set<string>>(() => new Set());

  const toggleCollapse = useCallback((fnId: string) => {
    setExpandedFnIds((prev) => {
      const next = new Set(prev);
      if (next.has(fnId)) next.delete(fnId);
      else next.add(fnId);
      return next;
    });
  }, []);

  const functionNodes = useMemo(
    () => nodes.filter((n) => n.kind === 'function' && (n.childCount ?? 0) > 0),
    [nodes]
  );

  const allCollapsed =
    functionNodes.length > 0 && functionNodes.every((fn) => !expandedFnIds.has(fn.id));

  const toggleAllFunctions = useCallback(() => {
    if (allCollapsed) {
      setExpandedFnIds(new Set(functionNodes.map((fn) => fn.id)));
    } else {
      setExpandedFnIds(new Set());
    }
  }, [allCollapsed, functionNodes]);

  const { flowNodes, flowEdges } = useMemo(() => {
    // Determine hidden nodes (belonging to any non-expanded function)
    const hiddenNodeIds = new Set<string>();
    const collapsedActiveFnIds = new Set<string>();
    const collapsedVisitedFnIds = new Set<string>();

    for (const n of nodes) {
      if (n.functionId && !expandedFnIds.has(n.functionId)) {
        hiddenNodeIds.add(n.id);
        if (n.id === activeNodeId) collapsedActiveFnIds.add(n.functionId);
        if (visitedNodeIds.has(n.id)) collapsedVisitedFnIds.add(n.functionId);
      }
    }

    const visibleNodes = nodes.filter((n) => !hiddenNodeIds.has(n.id));
    const visibleEdges = edges.filter(
      (e) => !hiddenNodeIds.has(e.source) && !hiddenNodeIds.has(e.target)
    );

    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'TB', nodesep: 48, ranksep: 58 });

    for (const n of visibleNodes) {
      const isCol = n.kind === 'function' && (n.childCount ?? 0) > 0 && !expandedFnIds.has(n.id);
      g.setNode(n.id, { width: NODE_WIDTH, height: isCol ? NODE_HEIGHT + 18 : NODE_HEIGHT });
    }
    for (const e of visibleEdges) {
      g.setEdge(e.source, e.target);
    }

    dagre.layout(g);

    const fNodes: Node<FlowNodeData>[] = visibleNodes.map((n) => {
      const isCol = n.kind === 'function' && (n.childCount ?? 0) > 0 && !expandedFnIds.has(n.id);
      const h = isCol ? NODE_HEIGHT + 18 : NODE_HEIGHT;
      const pos = g.node(n.id) ?? { x: 0, y: 0 };
      return {
        id: n.id,
        type: 'cfgNode',
        position: { x: pos.x - NODE_WIDTH / 2, y: pos.y - h / 2 },
        data: {
          cfgNode: n,
          isActive: n.id === activeNodeId || collapsedActiveFnIds.has(n.id),
          isVisited: visitedNodeIds.has(n.id) || collapsedVisitedFnIds.has(n.id),
          isCollapsed: isCol,
          onToggleCollapse: toggleCollapse,
        },
      };
    });

    const fEdges: Edge[] = visibleEdges.map((e) => {
      const isLoopBack = e.kind === 'loop-back';
      const isCallEdge = e.kind === 'call';
      const stroke =
        e.kind === 'true'
          ? '#34d399'
          : e.kind === 'false'
            ? '#f87171'
            : isLoopBack
              ? '#fbbf24'
              : isCallEdge
                ? '#06b6d4'
                : '#64748b';
      const isHighlighted = e.source === activeNodeId || e.target === activeNodeId;

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: isHighlighted || isLoopBack || isCallEdge,
        type: isLoopBack ? 'smoothstep' : 'default',
        style: {
          stroke: isHighlighted ? '#38bdf8' : stroke,
          strokeWidth: isHighlighted ? 2.5 : 1.6,
          strokeDasharray: isLoopBack || isCallEdge ? '5 4' : undefined,
        },
        labelStyle: {
          fill: isCallEdge ? '#67e8f9' : '#cbd5e1',
          fontSize: 11,
          fontWeight: 600,
        },
        labelBgStyle: {
          fill: '#0f172a',
          fillOpacity: 0.85,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isHighlighted ? '#38bdf8' : stroke,
        },
      };
    });

    return { flowNodes: fNodes, flowEdges: fEdges };
  }, [nodes, edges, activeNodeId, visitedNodeIds, expandedFnIds, toggleCollapse]);

  return (
    <div className="graph-canvas">
      {functionNodes.length > 0 && (
        <div className="graph-floating-bar">
          <button
            type="button"
            className="graph-floating-btn"
            onClick={toggleAllFunctions}
            title={allCollapsed ? t.expandAllFunctionsTitle : t.collapseAllFunctionsTitle}
          >
            {allCollapsed ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
            <span>{allCollapsed ? t.expandAllFunctions : t.collapseAllFunctions}</span>
          </button>
        </div>
      )}
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={1.8}
        onNodeClick={(_, node) => {
          const cfg = (node.data as FlowNodeData).cfgNode;
          if (cfg?.line && onSelectNodeLine) onSelectNodeLine(cfg.line);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#1e293b" gap={20} size={1} />
        <Controls className="graph-controls" />
        <MiniMap
          nodeColor={(n) => {
            const d = n.data as FlowNodeData | undefined;
            if (d?.isActive) return '#38bdf8';
            if (d?.isVisited) return '#60a5fa';
            return '#334155';
          }}
          maskColor="rgba(2, 6, 23, 0.7)"
          style={{ background: '#0f172a', border: '1px solid #1e293b' }}
        />
      </ReactFlow>
    </div>
  );
}
