import { useEffect, useState } from 'react';
import {
  Code2,
  Cpu,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  FastForward,
  X,
  Terminal,
  Timer,
  Zap,
  Clock,
  Info,
  GitMerge,
  Lock,
  Workflow,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  getEventLoopExamplesByRuntime,
  pickLocalized,
  type EventLoopRuntime,
  type LocalizedText,
  type LoopItem,
} from '../engine/eventLoopData';
import {
  PROMISE_COMBINATOR_EXAMPLES,
  THREAD_EXAMPLES,
  GO_CHANNEL_EXAMPLES,
  GO_MUTEX_EXAMPLES,
} from '../engine/concurrencyData';
import { CodeEditorPane } from './CodeEditorPane';
import { PromiseTimelineView } from './PromiseTimelineView';
import { ThreadsMutexView } from './ThreadsMutexView';
import { GoChannelsView } from './GoChannelsView';
import { useI18n } from '../i18n';

type ConcurrencyTab = EventLoopRuntime | 'promises' | 'threads' | 'go-channels' | 'go-mutex';
type ConcurrencyLanguage = 'js' | 'python' | 'go';

interface LanguageFeatureBadge {
  label: LocalizedText;
  kind: 'core' | 'caveat';
}

interface LanguageGroupConfig {
  id: ConcurrencyLanguage;
  label: string;
  accent: string;
  modes: { id: ConcurrencyTab; labelKey: 'modeEl' | 'modePromises' | 'modeAsyncio' | 'modeThreads' | 'modeGo' | 'modeGoMutex' }[];
  features: LanguageFeatureBadge[];
}

const LANGUAGE_GROUPS: LanguageGroupConfig[] = [
  {
    id: 'js',
    label: 'JavaScript / TS',
    accent: '#38bdf8',
    modes: [
      { id: 'js', labelKey: 'modeEl' },
      { id: 'promises', labelKey: 'modePromises' },
    ],
    features: [
      { label: { ru: 'Event Loop + Microtasks', en: 'Event Loop + Microtasks' }, kind: 'core' },
      { label: { ru: 'Promise.all / race / any / allSettled', en: 'Promise.all / race / any / allSettled' }, kind: 'core' },
      { label: { ru: 'Однопоточный (без OS Threads в main)', en: 'Single-threaded (no OS Threads in main)' }, kind: 'caveat' },
    ],
  },
  {
    id: 'python',
    label: 'Python',
    accent: '#a78bfa',
    modes: [
      { id: 'python', labelKey: 'modeAsyncio' },
      { id: 'threads', labelKey: 'modeThreads' },
    ],
    features: [
      { label: { ru: 'Кооперативный asyncio', en: 'Cooperative asyncio' }, kind: 'core' },
      { label: { ru: 'Потоки, Mutex, Race & Deadlock', en: 'Threads, Mutex, Race & Deadlock' }, kind: 'core' },
      { label: { ru: 'GIL ограничивает CPU-параллелизм', en: 'GIL limits CPU-bound parallelism' }, kind: 'caveat' },
    ],
  },
  {
    id: 'go',
    label: 'Go',
    accent: '#22d3ee',
    modes: [
      { id: 'go-channels', labelKey: 'modeGo' },
      { id: 'go-mutex', labelKey: 'modeGoMutex' },
    ],
    features: [
      { label: { ru: 'Лёгкие горутины (M:N планировщик)', en: 'Lightweight Goroutines (M:N scheduler)' }, kind: 'core' },
      { label: { ru: 'Каналы (CSP) + sync.Mutex', en: 'CSP Channels + sync.Mutex' }, kind: 'core' },
      { label: { ru: 'Истинный параллелизм без GIL', en: 'True multi-core parallelism (no GIL)' }, kind: 'core' },
    ],
  },
];

function getExamplesForTab(tab: ConcurrencyTab) {
  if (tab === 'js' || tab === 'python') return getEventLoopExamplesByRuntime(tab);
  if (tab === 'promises') return PROMISE_COMBINATOR_EXAMPLES;
  if (tab === 'threads') return THREAD_EXAMPLES;
  if (tab === 'go-mutex') return GO_MUTEX_EXAMPLES;
  return GO_CHANNEL_EXAMPLES;
}

export function EventLoopVisualizer() {
  const { locale, t } = useI18n();
  const [selectedLang, setSelectedLang] = useState<ConcurrencyLanguage>('js');
  const [activeTab, setActiveTab] = useState<ConcurrencyTab>('js');
  const [selectedExampleId, setSelectedExampleId] = useState<string>(
    getEventLoopExamplesByRuntime('js')[0].id
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1400);
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());

  const handleToggleBreakpoint = (line: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  };

  const handleClearBreakpoints = () => setBreakpoints(new Set());

  const handleContinueToBreakpoint = () => {
    setIsPlaying(false);
    for (let i = safeStepIndex + 1; i < activeExample.steps.length; i++) {
      const step = activeExample.steps[i] as { line?: number };
      if (step.line !== undefined && breakpoints.has(step.line)) {
        setStepIndex(i);
        return;
      }
    }
    setStepIndex(totalSteps - 1);
  };

  const langGroup =
    LANGUAGE_GROUPS.find((g) => g.id === selectedLang) ?? LANGUAGE_GROUPS[0];
  const isEventLoopTab = activeTab === 'js' || activeTab === 'python';
  const isJs = activeTab === 'js';

  const exampleList = getExamplesForTab(activeTab);
  const activeExample =
    exampleList.find((ex) => ex.id === selectedExampleId) ?? exampleList[0];

  const totalSteps = activeExample.steps.length;
  const safeStepIndex = Math.min(stepIndex, totalSteps - 1);

  const handleLanguageChange = (nextLang: ConcurrencyLanguage) => {
    if (nextLang === selectedLang) return;
    setSelectedLang(nextLang);
    const group = LANGUAGE_GROUPS.find((g) => g.id === nextLang) ?? LANGUAGE_GROUPS[0];
    const firstMode = group.modes[0].id;
    setActiveTab(firstMode);
    setSelectedExampleId(getExamplesForTab(firstMode)[0].id);
    setStepIndex(0);
    setIsPlaying(false);
    setBreakpoints(new Set());
  };

  const handleModeChange = (nextTab: ConcurrencyTab) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setSelectedExampleId(getExamplesForTab(nextTab)[0].id);
    setStepIndex(0);
    setIsPlaying(false);
    setBreakpoints(new Set());
  };

  const handleSelectExample = (id: string) => {
    setSelectedExampleId(id);
    setStepIndex(0);
    setIsPlaying(false);
    setBreakpoints(new Set());
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (safeStepIndex >= totalSteps - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeStepIndex, totalSteps, speedMs]);

  const handleTogglePlay = () => {
    if (safeStepIndex >= totalSteps - 1) {
      setStepIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const getModeLabel = (
    key: 'modeEl' | 'modePromises' | 'modeAsyncio' | 'modeThreads' | 'modeGo' | 'modeGoMutex'
  ) => {
    switch (key) {
      case 'modeEl':
        return t.eventLoopJsTab;
      case 'modePromises':
        return t.eventLoopPromisesTab;
      case 'modeAsyncio':
        return t.eventLoopPythonTab;
      case 'modeThreads':
        return t.eventLoopThreadsTab;
      case 'modeGo':
        return t.eventLoopGoTab;
      case 'modeGoMutex':
        return 'sync.Mutex & Race';
    }
  };

  const getModeIcon = (tab: ConcurrencyTab) => {
    switch (tab) {
      case 'js':
        return <Zap size={13} />;
      case 'promises':
        return <GitMerge size={13} />;
      case 'python':
        return <Cpu size={13} />;
      case 'threads':
      case 'go-mutex':
        return <Lock size={13} />;
      case 'go-channels':
        return <Workflow size={13} />;
    }
  };

  const renderItems = (items: LoopItem[], emptyText: string, reverse = false) => {
    if (items.length === 0) {
      return <div className="el-box__empty">{emptyText}</div>;
    }
    const list = reverse ? [...items].reverse() : items;
    return (
      <div className="el-items">
        {list.map((item) => (
          <div key={item.id} className={`el-item el-item--${item.kind ?? 'sync'}`}>
            <span className="el-item__label">{item.label}</span>
            {item.detail && <span className="el-item__detail">{item.detail}</span>}
          </div>
        ))}
      </div>
    );
  };

  const elExample = isEventLoopTab
    ? getEventLoopExamplesByRuntime(activeTab).find((ex) => ex.id === activeExample.id) ??
      getEventLoopExamplesByRuntime(activeTab)[0]
    : null;
  const elStep = elExample ? elExample.steps[safeStepIndex] : null;

  const promiseExample =
    activeTab === 'promises'
      ? PROMISE_COMBINATOR_EXAMPLES.find((ex) => ex.id === activeExample.id) ??
        PROMISE_COMBINATOR_EXAMPLES[0]
      : null;
  const promiseStep = promiseExample ? promiseExample.steps[safeStepIndex] : null;

  const threadExample =
    activeTab === 'threads'
      ? THREAD_EXAMPLES.find((ex) => ex.id === activeExample.id) ?? THREAD_EXAMPLES[0]
      : activeTab === 'go-mutex'
        ? GO_MUTEX_EXAMPLES.find((ex) => ex.id === activeExample.id) ?? GO_MUTEX_EXAMPLES[0]
        : null;
  const threadStep = threadExample ? threadExample.steps[safeStepIndex] : null;

  const goExample =
    activeTab === 'go-channels'
      ? GO_CHANNEL_EXAMPLES.find((ex) => ex.id === activeExample.id) ?? GO_CHANNEL_EXAMPLES[0]
      : null;
  const goStep = goExample ? goExample.steps[safeStepIndex] : null;

  const currentLine =
    elStep?.line ?? promiseStep?.line ?? threadStep?.line ?? goStep?.line ?? 1;

  const currentConsole =
    elStep?.consoleOutput ??
    promiseStep?.consoleOutput ??
    threadStep?.consoleOutput ??
    goStep?.consoleOutput ??
    [];

  const currentStatusText = elStep
    ? pickLocalized(elStep.loopStatus, locale)
    : promiseStep
      ? pickLocalized(promiseStep.statusLabel, locale)
      : threadStep
        ? pickLocalized(threadStep.statusLabel, locale)
        : goStep
          ? pickLocalized(goStep.statusLabel, locale)
          : '';

  const currentExplanation = elStep
    ? pickLocalized(elStep.explanation, locale)
    : promiseStep
      ? pickLocalized(promiseStep.explanation, locale)
      : threadStep
        ? pickLocalized(threadStep.explanation, locale)
        : goStep
          ? pickLocalized(goStep.explanation, locale)
          : '';

  const panelTitle =
    activeTab === 'js'
      ? t.eventLoopJsTitle
      : activeTab === 'python'
        ? t.eventLoopPythonTitle
        : activeTab === 'promises'
          ? t.eventLoopPromisesTitle
          : activeTab === 'threads' || activeTab === 'go-mutex'
            ? t.eventLoopThreadsTitle
            : t.eventLoopGoTitle;

  return (
    <div className="el-shell">
      {/* Row 1: Language selector + Language Concurrency Features */}
      <div className="el-toolbar el-toolbar--lang">
        <div className="el-runtime-tabs">
          {LANGUAGE_GROUPS.map((group) => {
            const active = group.id === selectedLang;
            return (
              <button
                key={group.id}
                className={`el-runtime-tab ${
                  active ? `el-runtime-tab--active el-runtime-tab--lang-${group.id}` : ''
                }`}
                onClick={() => handleLanguageChange(group.id)}
              >
                <span
                  className="el-lang-dot"
                  style={{ background: group.accent }}
                />
                <span>{group.label}</span>
                <span className="el-lang-count">{group.modes.length}</span>
              </button>
            );
          })}
        </div>

        {/* Highlighted features & caveats for the selected language */}
        <div className="el-lang-features">
          <span className="el-lang-features__title">{t.concurrencyFeaturesLabel}:</span>
          {langGroup.features.map((feat, idx) => (
            <span
              key={idx}
              className={`el-feature-chip el-feature-chip--${feat.kind}`}
            >
              {feat.kind === 'core' ? <Sparkles size={11} /> : <AlertCircle size={11} />}
              <span>{pickLocalized(feat.label, locale)}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Row 2: Mode switcher (within language) + Examples */}
      <div className="el-toolbar el-toolbar--sub">
        {langGroup.modes.length > 1 && (
          <div className="el-submode-tabs">
            {langGroup.modes.map((m) => (
              <button
                key={m.id}
                className={`el-submode-tab ${activeTab === m.id ? 'el-submode-tab--active' : ''}`}
                onClick={() => handleModeChange(m.id)}
              >
                {getModeIcon(m.id)}
                <span>{getModeLabel(m.labelKey)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="el-examples">
          <span className="el-examples__label">{t.eventLoopExamplesLabel}:</span>
          {exampleList.map((ex) => (
            <button
              key={ex.id}
              className={`example-pill ${ex.id === activeExample.id ? 'example-pill--active' : ''}`}
              onClick={() => handleSelectExample(ex.id)}
            >
              <span>{pickLocalized(ex.title, locale)}</span>
              <span className="example-pill__badge">{ex.badge}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split */}
      <div className="workspace-split">
        {/* Left: Code & Description */}
        <section className="pane pane--editor">
          <div className="pane-header">
            <div className="pane-header__left">
              <Code2 size={15} />
              <span>{pickLocalized(activeExample.title, locale)}</span>
              <span className="mode-pill">{activeExample.badge}</span>
            </div>
          </div>

          <div className="el-desc-banner">
            <Info size={14} className="el-desc-banner__icon" />
            <span>{pickLocalized(activeExample.description, locale)}</span>
          </div>

          <CodeEditorPane
            code={activeExample.code}
            language={activeExample.language}
            activeLine={currentLine}
            hotspots={[]}
            breakpoints={breakpoints}
            onToggleBreakpoint={handleToggleBreakpoint}
            onChange={() => {}}
          />
        </section>

        {/* Right: Diagram + Console + Playback */}
        <section className="pane pane--visual">
          <div className="pane-header">
            <div className="pane-header__left">
              <RefreshCw
                size={15}
                className={isPlaying ? 'el-spin' : ''}
                style={{ color: langGroup.accent }}
              />
              <span>{panelTitle}</span>
              <span className="mode-pill">
                {t.playbackStep} {safeStepIndex + 1} / {totalSteps}
              </span>
            </div>
          </div>

          <div className="el-visual-body">
            {/* Status & Explanation Banner */}
            <div className={`el-status-card el-status-card--${elStep?.phase ?? 'sync'}`}>
              <div className="el-status-card__top">
                <span className="el-status-badge">
                  <RefreshCw
                    size={12}
                    className={elStep?.phase !== 'done' ? 'el-spin-slow' : ''}
                  />
                  {currentStatusText}
                </span>
                <span className="el-line-pill">Line {currentLine}</span>
              </div>
              <p className="el-status-card__text">{currentExplanation}</p>
            </div>

            {/* Active Visualization Body */}
            {elStep && (
              <div className="el-grid">
                <div
                  className={`el-box el-box--stack ${
                    elStep.activeTransfer === 'priority-to-stack' ||
                    elStep.activeTransfer === 'secondary-to-stack'
                      ? 'el-box--highlight'
                      : ''
                  }`}
                >
                  <div className="el-box__header">
                    <Layers size={14} />
                    <span>{isJs ? t.elCallStack : t.elPyRunning}</span>
                    <span className="el-box__count">{elStep.callStack.length}</span>
                  </div>
                  <div className="el-box__body">
                    {renderItems(elStep.callStack, t.elEmpty, true)}
                  </div>
                </div>

                <div
                  className={`el-box el-box--host ${
                    elStep.activeTransfer === 'stack-to-host' ? 'el-box--highlight' : ''
                  }`}
                >
                  <div className="el-box__header">
                    <Timer size={14} />
                    <span>{isJs ? t.elWebApis : t.elPySelector}</span>
                    <span className="el-box__count">{elStep.asyncHost.length}</span>
                  </div>
                  <div className="el-box__body">
                    {renderItems(elStep.asyncHost, t.elEmpty)}
                  </div>
                </div>

                <div
                  className={`el-box el-box--priority ${
                    elStep.activeTransfer === 'stack-to-priority' ||
                    elStep.activeTransfer === 'host-to-priority'
                      ? 'el-box--highlight'
                      : ''
                  }`}
                >
                  <div className="el-box__header">
                    <Zap size={14} />
                    <span>{isJs ? t.elMicrotasks : t.elPyReadyQueue}</span>
                    <span className="el-box__count">{elStep.priorityQueue.length}</span>
                  </div>
                  <div className="el-box__body">
                    {renderItems(elStep.priorityQueue, t.elEmpty)}
                  </div>
                </div>

                <div
                  className={`el-box el-box--secondary ${
                    elStep.activeTransfer === 'host-to-secondary' ||
                    elStep.activeTransfer === 'stack-to-secondary'
                      ? 'el-box--highlight'
                      : ''
                  }`}
                >
                  <div className="el-box__header">
                    <Clock size={14} />
                    <span>{isJs ? t.elMacrotasks : t.elPySuspended}</span>
                    <span className="el-box__count">{elStep.secondaryQueue.length}</span>
                  </div>
                  <div className="el-box__body">
                    {renderItems(elStep.secondaryQueue, t.elEmpty)}
                  </div>
                </div>
              </div>
            )}

            {promiseStep && promiseExample && (
              <PromiseTimelineView
                step={promiseStep}
                combinatorLabel={promiseExample.badge}
              />
            )}

            {threadStep && <ThreadsMutexView step={threadStep} />}

            {goStep && <GoChannelsView step={goStep} />}

            {/* Console Output */}
            <div className="el-console">
              <div className="el-console__header">
                <Terminal size={13} />
                <span>{t.consoleOutput}</span>
              </div>
              <div className="el-console__body">
                {currentConsole.length === 0 ? (
                  <span className="el-console__empty">{t.noConsoleOutput}</span>
                ) : (
                  currentConsole.map((line, idx) => (
                    <div key={`${idx}-${line}`} className="el-console__line">
                      <span className="el-console__prompt">&gt;</span>
                      <span>{line}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="playback-bar">
            <div className="playback-controls">
              <button
                className="icon-btn"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(0);
                }}
                title={t.playbackReset}
                disabled={safeStepIndex === 0}
              >
                <RotateCcw size={15} />
              </button>
              <button
                className="icon-btn"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((p) => Math.max(0, p - 1));
                }}
                title={t.playbackPrev}
                disabled={safeStepIndex === 0}
              >
                <SkipBack size={15} />
              </button>
              <button
                className="play-btn"
                onClick={handleTogglePlay}
                title={isPlaying ? t.playbackPause : t.playbackPlay}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button
                className="icon-btn"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((p) => Math.min(totalSteps - 1, p + 1));
                }}
                title={t.playbackNext}
                disabled={safeStepIndex >= totalSteps - 1}
              >
                <SkipForward size={15} />
              </button>
              <button
                className={`icon-btn breakpoint-continue-btn ${breakpoints.size > 0 ? 'breakpoint-continue-btn--active' : ''}`}
                onClick={handleContinueToBreakpoint}
                title={t.continueToBreakpoint}
                disabled={totalSteps === 0 || breakpoints.size === 0 || safeStepIndex >= totalSteps - 1}
              >
                <FastForward size={15} />
                {breakpoints.size > 0 && (
                  <span className="breakpoint-count-badge">{breakpoints.size}</span>
                )}
              </button>
              {breakpoints.size > 0 && (
                <button
                  className="icon-btn breakpoint-clear-btn"
                  onClick={handleClearBreakpoints}
                  title={t.clearBreakpoints}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="playback-scrubber">
              <span className="playback-counter">
                {t.playbackStep} <strong>{safeStepIndex + 1}</strong> / {totalSteps}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, totalSteps - 1)}
                value={safeStepIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  setStepIndex(Number(e.target.value));
                }}
                className="scrubber-input"
              />
            </div>

            <div className="playback-speed">
              <select
                className="speed-select"
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
              >
                <option value={2200}>0.5x</option>
                <option value={1400}>1x</option>
                <option value={800}>1.5x</option>
                <option value={450}>2x</option>
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
