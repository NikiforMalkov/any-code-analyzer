import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GitFork,
  Play,
  Sparkles,
  AlertTriangle,
  Code2,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { analyzeCode } from './engine';
import { CODE_EXAMPLES } from './engine/examples';
import { LANGUAGE_LABELS } from './engine/languageDetector';
import { getComplexityColor } from './engine/complexityAnalyzer';
import type { AnalysisResult, SupportedLanguage } from './engine/types';
import { CodeEditorPane } from './components/CodeEditorPane';
import { ExecutionGraph } from './components/ExecutionGraph';
import { VariableInspector } from './components/VariableInspector';
import { PlaybackBar } from './components/PlaybackBar';
import { EventLoopVisualizer } from './components/EventLoopVisualizer';
import { ArrayVisualizer } from './components/ArrayVisualizer';
import { useI18n, type Locale } from './i18n';

export default function App() {
  const { locale, setLocale, t } = useI18n();
  const [activeView, setActiveView] = useState<'analyzer' | 'event-loop'>('analyzer');
  const [code, setCode] = useState(CODE_EXAMPLES[0].code);
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('auto');
  const [result, setResult] = useState<AnalysisResult>(() =>
    analyzeCode(CODE_EXAMPLES[0].code, 'auto', locale)
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(650);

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

  const handleSelectExample = (exampleId: string) => {
    const ex = CODE_EXAMPLES.find((e) => e.id === exampleId);
    if (!ex) return;
    setCode(ex.code);
    setSelectedLanguage(ex.language);
    runAnalysis(ex.code, ex.language);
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
        </div>

        {activeView === 'analyzer' && (
          <div className="header-examples">
            {CODE_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                className="example-pill"
                onClick={() => handleSelectExample(ex.id)}
                title={t.loadExampleTitle(ex.title, ex.language)}
              >
                <span>{ex.title}</span>
                <span className="example-pill__badge">{ex.badge}</span>
              </button>
            ))}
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

            <VariableInspector step={currentStep} complexity={result.complexity} />
          </div>

          <PlaybackBar
            steps={result.steps}
            currentStepIndex={currentStepIndex}
            isPlaying={isPlaying}
            speedMs={speedMs}
            onStepChange={(idx) => {
              setIsPlaying(false);
              setCurrentStepIndex(idx);
            }}
            onTogglePlay={handleTogglePlay}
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
