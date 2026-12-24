import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GitFork,
  Play,
  Sparkles,
  AlertTriangle,
  Code2,
  Layers,
  RefreshCw,
  BookOpen,
  ChevronDown,
  Check,
  MemoryStick,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { analyzeCode } from './engine';
import { CODE_EXAMPLES } from './engine/examples';
import { randomizeCodeInputs } from './engine/inputRandomizer';
import { LANGUAGE_LABELS } from './engine/languageDetector';
import { getComplexityColor } from './engine/complexityAnalyzer';
import type { AnalysisResult, SupportedLanguage } from './engine/types';
import { CodeEditorPane } from './components/CodeEditorPane';
import { ExecutionGraph } from './components/ExecutionGraph';
import { VariableInspector } from './components/VariableInspector';
import { PlaybackBar } from './components/PlaybackBar';
import { EventLoopVisualizer } from './components/EventLoopVisualizer';
import { GcMemoryVisualizer } from './components/GcMemoryVisualizer';
import { ArrayVisualizer } from './components/ArrayVisualizer';
import { AlgorithmRaceVisualizer } from './components/AlgorithmRaceVisualizer';
import { useI18n, type Locale } from './i18n';

export default function App() {
  const { locale, setLocale, t } = useI18n();
  const [activeView, setActiveView] = useState<'analyzer' | 'event-loop' | 'gc-memory' | 'race'>('analyzer');
  const [code, setCode] = useState(CODE_EXAMPLES[0].code);
  const [selectedExampleId, setSelectedExampleId] = useState<string>(CODE_EXAMPLES[0].id);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const examplesMenuRef = useRef<HTMLDivElement>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('auto');
  const [result, setResult] = useState<AnalysisResult>(() =>
    analyzeCode(CODE_EXAMPLES[0].code, 'auto', locale)
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(650);
  const [randomSize, setRandomSize] = useState(5);
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());

  const handleToggleBreakpoint = useCallback((line: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  }, []);

  const handleClearBreakpoints = useCallback(() => {
    setBreakpoints(new Set());
  }, []);

  // Remove breakpoints that exceed the current file line count
  useEffect(() => {
    const lineCount = code.split('\n').length;
    setBreakpoints((prev) => {
      let changed = false;
      const next = new Set<number>();
      for (const bp of prev) {
        if (bp >= 1 && bp <= lineCount) {
          next.add(bp);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [code]);

  const handleContinueToBreakpoint = useCallback(() => {
    if (result.steps.length === 0) return;
    setIsPlaying(false);
    for (let i = currentStepIndex + 1; i < result.steps.length; i++) {
      if (breakpoints.has(result.steps[i].line)) {
        setCurrentStepIndex(i);
        return;
      }
    }
    setCurrentStepIndex(result.steps.length - 1);
  }, [breakpoints, currentStepIndex, result.steps]);

  const runAnalysis = useCallback(
    (sourceCode: string, lang: SupportedLanguage, activeLocale: Locale = locale) => {
      const next = analyzeCode(sourceCode, lang, activeLocale);
      setResult(next);
      setCurrentStepIndex(0);
      setIsPlaying(false);
    },
    [locale]
  );

  // Re-translate analysis output when UI locale changes
  useEffect(() => {
    setResult(analyzeCode(code, selectedLanguage, locale));
  }, [locale]);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentStepIndex >= result.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setCurrentStepIndex((prev) => Math.min(result.steps.length - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStepIndex, result.steps.length, speedMs]);

  const currentStep = result.steps[currentStepIndex];

  const visitedNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i <= currentStepIndex && i < result.steps.length; i++) {
      set.add(result.steps[i].nodeId);
    }
    return set;
  }, [result.steps, currentStepIndex]);

  // Close examples dropdown on outside click or Escape
  useEffect(() => {
    if (!examplesOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (examplesMenuRef.current && !examplesMenuRef.current.contains(e.target as Node)) {
        setExamplesOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExamplesOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [examplesOpen]);

  const activeExample = useMemo(
    () => CODE_EXAMPLES.find((e) => e.id === selectedExampleId) ?? CODE_EXAMPLES[0],
    [selectedExampleId]
  );

  const handleSelectExample = (exampleId: string) => {
    const ex = CODE_EXAMPLES.find((e) => e.id === exampleId);
    if (!ex) return;
    setSelectedExampleId(ex.id);
    setExamplesOpen(false);
    setCode(ex.code);
    setSelectedLanguage(ex.language);
    setBreakpoints(new Set());
    runAnalysis(ex.code, ex.language);
  };

  const handleRandomizeInputs = (nextSize = randomSize) => {
    const clamped = Math.max(2, Math.min(20, nextSize));
    setRandomSize(clamped);
    const nextCode = randomizeCodeInputs(code, { arrayLength: clamped, scalarN: clamped });
    setCode(nextCode);
    runAnalysis(nextCode, selectedLanguage);
  };

  const handleTogglePlay = () => {
    if (currentStepIndex >= result.steps.length - 1) {
      setCurrentStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const compColor = getComplexityColor(result.complexity.time);

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="app-header">
        <div className="brand">
          <div className="brand__icon">
            <GitFork size={18} />
          </div>
          <div>
            <h1 className="brand__title">Any Code Analyzer</h1>
            <p className="brand__sub">{t.brandSub}</p>
          </div>
        </div>

        <div className="header-mode-switch">
          <button
            className={`mode-switch-btn ${activeView === 'analyzer' ? 'mode-switch-btn--active' : ''}`}
            onClick={() => setActiveView('analyzer')}
          >
            <GitFork size={14} />
            <span>{t.modeAnalyzerBtn}</span>
          </button>
          <button
            className={`mode-switch-btn ${activeView === 'event-loop' ? 'mode-switch-btn--active mode-switch-btn--loop' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setActiveView('event-loop');
            }}
          >
            <RefreshCw size={14} />
            <span>{t.modeEventLoopBtn}</span>
          </button>
          <button
            className={`mode-switch-btn ${activeView === 'gc-memory' ? 'mode-switch-btn--active mode-switch-btn--gc' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setActiveView('gc-memory');
            }}
          >
            <MemoryStick size={14} />
            <span>{t.modeGcBtn}</span>
          </button>
          <button
            className={`mode-switch-btn ${activeView === 'race' ? 'mode-switch-btn--active mode-switch-btn--race' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setActiveView('race');
            }}
          >
            <Trophy size={14} />
            <span>{t.modeRaceBtn}</span>
          </button>
        </div>

        {activeView === 'analyzer' && (
          <div className="header-examples" ref={examplesMenuRef}>
            <button
              type="button"
              className={`examples-dropdown-trigger ${examplesOpen ? 'examples-dropdown-trigger--open' : ''}`}
              onClick={() => setExamplesOpen((o) => !o)}
              aria-expanded={examplesOpen}
              aria-haspopup="listbox"
            >
              <BookOpen size={13} className="examples-dropdown-trigger__icon" />
              <span className="examples-dropdown-trigger__label">{activeExample.title}</span>
              <span className="example-pill__badge">{activeExample.badge}</span>
              <ChevronDown
                size={14}
                className={`examples-dropdown-trigger__chevron ${examplesOpen ? 'is-open' : ''}`}
              />
            </button>

            {examplesOpen && (
              <div className="examples-dropdown-menu" role="listbox">
                {CODE_EXAMPLES.map((ex) => {
                  const isActive = ex.id === selectedExampleId;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`examples-dropdown-item ${isActive ? 'examples-dropdown-item--active' : ''}`}
                      onClick={() => handleSelectExample(ex.id)}
                      title={t.loadExampleTitle(ex.title, ex.language)}
                    >
                      <div className="examples-dropdown-item__left">
                        <span className="examples-dropdown-item__check">
                          {isActive ? <Check size={13} /> : null}
                        </span>
                        <span className="examples-dropdown-item__title">{ex.title}</span>
                      </div>
                      <div className="examples-dropdown-item__right">
                        <span className="examples-dropdown-item__lang">
                          {LANGUAGE_LABELS[ex.language]}
                        </span>
                        <span className="example-pill__badge">{ex.badge}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="header-actions">
          <select
            className="lang-select"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            aria-label={t.interfaceLanguageAria}
          >
            <option value="ru">RU · Русский</option>
            <option value="en">EN · English</option>
          </select>

          {activeView === 'analyzer' && (
            <>
              <select
                className="lang-select"
                value={selectedLanguage}
                onChange={(e) => {
                  const lang = e.target.value as SupportedLanguage;
                  setSelectedLanguage(lang);
                  runAnalysis(code, lang);
                }}
                aria-label={t.languageAria}
              >
                {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((lang) => (
                  <option key={lang} value={lang}>
                    {lang === 'auto' ? t.autoDetect : LANGUAGE_LABELS[lang]}
                  </option>
                ))}
              </select>

              <div className="randomize-group" title={t.randomizeSizeHint}>
                <button
                  type="button"
                  className="randomize-step-btn"
                  onClick={() => handleRandomizeInputs(randomSize - 1)}
                  disabled={randomSize <= 2}
                  aria-label="Decrease size"
                >
                  −
                </button>
                <span className="randomize-size-val">n={randomSize}</span>
                <button
                  type="button"
                  className="randomize-step-btn"
                  onClick={() => handleRandomizeInputs(randomSize + 1)}
                  disabled={randomSize >= 20}
                  aria-label="Increase size"
                >
                  +
                </button>
                <button
                  type="button"
                  className="randomize-btn"
                  onClick={() => handleRandomizeInputs(randomSize)}
                  title={t.randomizeInputs}
                >
                  <Shuffle size={14} />
                  <span>{t.randomizeInputsShort}</span>
                </button>
              </div>

              <button
                className="run-btn"
                onClick={() => runAnalysis(code, selectedLanguage)}
              >
                <Play size={15} />
                <span>{t.buildGraph}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {activeView === 'event-loop' ? (
        <EventLoopVisualizer />
      ) : activeView === 'gc-memory' ? (
        <GcMemoryVisualizer />
      ) : activeView === 'race' ? (
        <AlgorithmRaceVisualizer />
      ) : (
        /* Main Split Workspace */
        <main className="workspace-split">
        {/* Left Pane: Code Editor */}
        <section className="pane pane--editor">
          <div className="pane-header">
            <div className="pane-header__left">
              <Code2 size={15} />
              <span>{t.sourceCode}</span>
              <span className="mode-pill">
                {LANGUAGE_LABELS[result.language]} ·{' '}
                {result.mode === 'real-js' ? t.modeRealJs : t.modeUniversal}
              </span>
            </div>
            <div
              className="header-complexity-pill"
              style={{
                background: compColor.bg,
                color: compColor.text,
                borderColor: compColor.border,
              }}
            >
              <Sparkles size={12} />
              <span>{t.timeShort}: {result.complexity.time}</span>
              <span className="divider">·</span>
              <span>{t.spaceShort}: {result.complexity.space}</span>
            </div>
          </div>

          {result.error && (
            <div className="error-banner">
              <AlertTriangle size={14} />
              <span>{result.error}</span>
            </div>
          )}

          <CodeEditorPane
            code={code}
            language={result.language}
            activeLine={currentStep?.line}
            hotspots={result.complexity.hotspots}
            breakpoints={breakpoints}
            onToggleBreakpoint={handleToggleBreakpoint}
            onChange={setCode}
          />
        </section>

        {/* Right Pane: Graph + Inspector */}
        <section className="pane pane--visual">
          <div className="pane-header">
            <div className="pane-header__left">
              <Layers size={15} />
              <span>{t.executionGraph}</span>
              <span className="mode-pill">
                {t.graphStats(result.nodes.length, result.edges.length)}
              </span>
            </div>
          </div>

          <div className="visual-body">
            <div className="graph-wrapper">
              <div className="graph-stage">
                <ExecutionGraph
                  nodes={result.nodes}
                  edges={result.edges}
                  activeNodeId={currentStep?.nodeId}
                  visitedNodeIds={visitedNodeIds}
                  onSelectNodeLine={(line) => {
                    const idx = result.steps.findIndex((s) => s.line === line);
                    if (idx >= 0) {
                      setIsPlaying(false);
                      setCurrentStepIndex(idx);
                    }
                  }}
                />
              </div>
              <ArrayVisualizer
                steps={result.steps}
                currentStepIndex={currentStepIndex}
              />
            </div>

            <VariableInspector
              step={currentStep}
              complexity={result.complexity}
              language={result.language}
              code={code}
              selectedLanguage={selectedLanguage}
              totalSteps={result.steps.length}
            />
          </div>

          <PlaybackBar
            steps={result.steps}
            currentStepIndex={currentStepIndex}
            isPlaying={isPlaying}
            speedMs={speedMs}
            breakpointsCount={breakpoints.size}
            onStepChange={(idx) => {
              setIsPlaying(false);
              setCurrentStepIndex(idx);
            }}
            onTogglePlay={handleTogglePlay}
            onContinueToBreakpoint={handleContinueToBreakpoint}
            onClearBreakpoints={handleClearBreakpoints}
            onReset={() => {
              setIsPlaying(false);
              setCurrentStepIndex(0);
            }}
            onSpeedChange={setSpeedMs}
          />
        </section>
      </main>
      )}
    </div>
  );
}
