import { Cpu, Terminal, Variable, ArrowRight, Sparkles, MemoryStick, Layers } from 'lucide-react';
import { getComplexityColor } from '../engine/complexityAnalyzer';
import { formatBytes, getMemoryProfile } from '../engine/memoryModel';
import type { ComplexityInfo, ExecutionStep, ResolvedLanguage, SupportedLanguage } from '../engine/types';
import { useI18n } from '../i18n';
import { StackHeapDiagram } from './StackHeapDiagram';
import { ComplexityChart } from './ComplexityChart';

interface VariableInspectorProps {
  step?: ExecutionStep;
  complexity: ComplexityInfo;
  language: ResolvedLanguage;
  code: string;
  selectedLanguage: SupportedLanguage;
  totalSteps: number;
}

export function VariableInspector({
  step,
  complexity,
  language,
  code,
  selectedLanguage,
  totalSteps,
}: VariableInspectorProps) {
  const { t } = useI18n();
  const timeColor = getComplexityColor(complexity.time);
  const spaceColor = getComplexityColor(complexity.space);
  const profile = getMemoryProfile(language);

  const variables = step?.variables ?? [];
  const consoleLines = step?.consoleOutput ?? [];
  const scopes = step?.scopes ?? [];
  const showScopeChain =
    profile.supportsClosures &&
    (scopes.length > 1 || scopes.some((s) => s.kind === 'closure'));

  const gcBadgeLabel =
    profile.gcStrategy === 'mark-and-sweep'
      ? t.gcBadgeMarkSweep
      : profile.gcStrategy === 'refcount-cyclic'
        ? t.gcBadgeRefCount
        : t.gcBadgeNone;

  return (
    <div className="inspector-panel">
      {/* Complexity Overview */}
      <div className="inspector-section">
        <div className="inspector-section__title">
          <Cpu size={14} />
          <span>{t.algorithmComplexity}</span>
        </div>
        <div className="complexity-cards">
          <div
            className="complexity-card"
            style={{ background: timeColor.bg, borderColor: timeColor.border }}
          >
            <span className="complexity-card__label">{t.timeLabel}</span>
            <span className="complexity-card__value" style={{ color: timeColor.text }}>
              {complexity.time}
            </span>
          </div>
          <div
            className="complexity-card"
            style={{ background: spaceColor.bg, borderColor: spaceColor.border }}
          >
            <span className="complexity-card__label">{t.spaceLabel}</span>
            <span className="complexity-card__value" style={{ color: spaceColor.text }}>
              {complexity.space}
            </span>
          </div>
        </div>
        <p className="complexity-reason">{complexity.reason}</p>
        <ComplexityChart
          code={code}
          language={selectedLanguage}
          complexity={complexity}
          baseStepsCount={totalSteps}
        />
      </div>

      {/* Memory Usage */}
      {step?.memory && (
        <div className="inspector-section">
          <div className="inspector-section__title">
            <MemoryStick size={14} />
            <span>{t.memoryUsage}</span>
            <span className="inspector-model-pill">{step.memory.modelName}</span>
          </div>
          <div className="memory-grid">
            <div className="memory-stat">
              <span className="memory-stat__label">{t.memoryTotal}</span>
              <span className="memory-stat__value">{formatBytes(step.memory.totalBytes)}</span>
            </div>
            <div className="memory-stat">
              <span className="memory-stat__label">{t.memoryPeak}</span>
              <span className="memory-stat__value memory-stat__value--peak">
                {formatBytes(step.memory.peakBytes)}
              </span>
            </div>
            <div className="memory-stat">
              <span className="memory-stat__label">{t.memoryStack}</span>
              <span className="memory-stat__value memory-stat__value--stack">
                {formatBytes(step.memory.stackBytes)}
              </span>
            </div>
            <div className="memory-stat">
              <span className="memory-stat__label">{t.memoryHeap}</span>
              <span className="memory-stat__value memory-stat__value--heap">
                {formatBytes(step.memory.heapBytes)}
              </span>
            </div>
          </div>

          <div className="memory-gc-row">
            <span className={`memory-gc-pill memory-gc-pill--${profile.gcStrategy}`}>
              {gcBadgeLabel}
            </span>
          </div>

          {profile.supportsHeapReferences && <StackHeapDiagram variables={variables} />}
        </div>
      )}

      {/* Scope Chain & Closures (only for languages supporting lexical closures) */}
      {showScopeChain && (
        <div className="inspector-section">
          <div className="inspector-section__title">
            <Layers size={14} />
            <span>{t.scopeChainTitle}</span>
            <span className="inspector-count">{scopes.length}</span>
          </div>
          <div className="scope-chain-list">
            {scopes.map((frame) => (
              <div key={frame.id} className={`scope-frame scope-frame--${frame.kind}`}>
                <div className="scope-frame__header">
                  <span className="scope-frame__label">{frame.label}</span>
                  <span className={`scope-frame__badge scope-frame__badge--${frame.kind}`}>
                    {frame.kind === 'closure'
                      ? `${t.scopeClosureRetained} ${frame.retainedBy ?? ''}`.trim()
                      : frame.kind === 'global'
                        ? 'Global'
                        : 'Frame'}
                  </span>
                </div>
                {frame.variables.length > 0 && (
                  <div className="scope-frame__vars">
                    {frame.variables.map((v) => (
                      <span key={v.name} className="scope-var-chip">
                        <strong>{v.name}</strong>: {v.value}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Variables at Current Step */}
      <div className="inspector-section inspector-section--grow">
        <div className="inspector-section__title">
          <Variable size={14} />
          <span>{t.variablesStep((step?.stepIndex ?? 0) + 1)}</span>
          <span className="inspector-count">{variables.length}</span>
        </div>

        {variables.length === 0 ? (
          <div className="inspector-empty">{t.noActiveVariables}</div>
        ) : (
          <div className="var-list">
            {variables.map((v) => (
              <div
                key={v.name}
                className={`var-row ${v.changed ? 'var-row--changed' : ''} ${
                  v.isNew ? 'var-row--new' : ''
                }`}
              >
                <div className="var-row__left">
                  <span className="var-name">{v.name}</span>
                  <div className="var-meta-group">
                    {v.refId && (
                      <span className="var-ref-pill">
                        {v.refId}
                        {v.refCount && v.refCount > 1 ? ` · ×${v.refCount}` : ''}
                      </span>
                    )}
                    {v.cowSeparated && <span className="var-cow-pill">CoW</span>}
                    {v.memoryBytes !== undefined && (
                      <span
                        className={`var-mem-pill var-mem-pill--${v.memoryRegion ?? 'stack'}`}
                      >
                        {formatBytes(v.memoryBytes)} · {v.memoryRegion ?? 'stack'}
                      </span>
                    )}
                    <span className="var-type">{v.type}</span>
                  </div>
                </div>
                <div className="var-row__right">
                  {v.changed && v.previousValue !== undefined && (
                    <>
                      <span className="var-prev">{v.previousValue}</span>
                      <ArrowRight size={12} className="var-arrow" />
                    </>
                  )}
                  <span className="var-value">{v.value}</span>
                  {v.isNew && (
                    <span className="var-badge var-badge--new">
                      <Sparkles size={10} /> NEW
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Console Output */}
      <div className="inspector-section inspector-section--console">
        <div className="inspector-section__title">
          <Terminal size={14} />
          <span>{t.consoleOutput}</span>
        </div>
        <div className="console-box">
          {consoleLines.length === 0 ? (
            <span className="console-empty">{t.noConsoleOutput}</span>
          ) : (
            consoleLines.map((line, idx) => (
              <div key={idx} className="console-line">
                <span className="console-prompt">&gt;</span> {line}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
