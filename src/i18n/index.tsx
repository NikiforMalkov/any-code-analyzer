import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export type Locale = 'ru' | 'en';

export const translations = {
  ru: {
    brandSub: 'Граф выполнения · Переменные · Сложность O(…)',
    loadExampleTitle: (title: string, lang: string) => `Загрузить пример: ${title} (${lang})`,
    languageAria: 'Выбор языка',
    buildGraph: 'Построить граф',
    sourceCode: 'Исходный код',
    modeRealJs: 'AST-интерпретатор',
    modeUniversal: 'Универсальный симулятор',
    timeShort: 'Time',
    spaceShort: 'Space',
    executionGraph: 'Граф выполнения',
    graphStats: (nodes: number, edges: number) => `${nodes} узлов · ${edges} связей`,
    expandFunction: 'Раскрыть функцию',
    collapseFunction: 'Свернуть функцию',
    expandAllFunctions: 'Раскрыть функции',
    collapseAllFunctions: 'Свернуть функции',
    expandAllFunctionsTitle: 'Раскрыть все функции',
    collapseAllFunctionsTitle: 'Свернуть все функции',
    executionCountTitle: 'Количество выполнений',
    fnComplexityTitle: (c: string) => `Сложность функции: ${c}`,
    nodeComplexityTitle: (c: string) => `Сложность узла: ${c}`,
    collapsedMeta: (count: number) => `Свёрнуто · ${count} узл.`,
    algorithmComplexity: 'Сложность алгоритма',
    timeLabel: 'Время (Time)',
    spaceLabel: 'Память (Space)',
    variablesStep: (step: number) => `Переменные (Шаг ${step})`,
    noActiveVariables: 'Нет активных переменных на этом шаге',
    consoleOutput: 'Вывод консоли',
    noConsoleOutput: 'Пока нет вывода…',
    playbackReset: 'В начало',
    playbackPrev: 'Предыдущий шаг',
    playbackPause: 'Пауза',
    playbackPlay: 'Воспроизвести по шагам',
    playbackNext: 'Следующий шаг',
    playbackStep: 'Шаг',
    interfaceLanguageAria: 'Язык интерфейса',
    memoryUsage: 'Использование памяти',
    memoryTotal: 'Всего',
    memoryPeak: 'Пик',
    memoryStack: 'Стек',
    memoryHeap: 'Куча',
    autoDetect: 'Автоопределение',
    complexityLogLoop: 'Логарифмический цикл (деление диапазона)',
    complexityNestedLoop: (depth: number) => `Вложенный цикл (глубина ${depth})`,
    complexityLinearLoop: 'Линейный цикл',
    complexityBuiltinSort: 'Встроенная сортировка',
    complexityBranchingRecursion: (fnName: string) => `Ветвящаяся рекурсия (${fnName})`,
    complexityBranchingRecursionReason: (fnName: string) =>
      `Ветвящаяся рекурсия в функции ${fnName}() даёт экспоненциальный рост O(2ⁿ)`,
    complexityLinearRecursion: (fnName: string) => `Линейная рекурсия (${fnName})`,
    complexityLinearRecursionReason: (fnName: string) =>
      `Рекурсивный вызов ${fnName}() использует стек вызовов O(n)`,
    complexityReasonO1: 'Нет циклов и рекурсии — выполняется за константное время',
    complexityReasonOLogN: 'Область поиска уменьшается вдвое на каждой итерации',
    complexityReasonON: 'Один проход по данным в линейном цикле',
    complexityReasonONLogN: 'Сортировка или комбинация линейного и логарифмического циклов',
    complexityReasonON2: 'Вложенные циклы (глубина 2) — квадратичная сложность',
    complexityReasonON3: 'Тройная вложенность циклов — кубическая сложность',
    complexityReasonO2N: 'Экспоненциальное ветвление вызовов',
    engineProgramStart: 'Начало программы',
    engineProgramEnd: 'Завершение программы',
    engineExecutionStart: 'Старт выполнения',
    engineExecutionEnd: 'Выполнение завершено',
    engineBreakLoop: 'break (выход из цикла)',
    engineLoopCheck: (condExpr: string, result: boolean) =>
      `Проверка цикла: ${condExpr} → ${result}`,
    engineFunctionCall: (fnName: string, args: string) => `Вызов ${fnName}(${args})`,
    modeAnalyzerBtn: 'Анализатор кода',
    modeEventLoopBtn: 'Event Loop',
    eventLoopJsTab: 'JS / TS Event Loop',
    eventLoopPythonTab: 'Python asyncio',
    eventLoopPromisesTab: 'Promise Combinators',
    eventLoopThreadsTab: 'Потоки & Deadlock',
    eventLoopGoTab: 'Go Channels',
    eventLoopExamplesLabel: 'Примеры',
    eventLoopJsTitle: 'Визуализация Event Loop (JS / TS)',
    eventLoopPythonTitle: 'Принцип работы Event Loop (Python asyncio)',
    eventLoopPromisesTitle: 'Временная шкала комбинаторов Promise',
    eventLoopThreadsTitle: 'Потоки, Race Condition, Мьютекс и Deadlock',
    eventLoopGoTitle: 'Go Goroutines & Каналы (Channels)',
    promiseTimelineAxis: 'Временная шкала выполнения',
    threadsSectionLabel: 'Потоки (Threads)',
    mutexesSectionLabel: 'Мьютексы (Locks)',
    mutexOwnerLabel: 'Владелец',
    mutexFreeLabel: 'Свободен',
    mutexQueueLabel: 'Очередь',
    sharedMemoryLabel: 'Общий ресурс (Shared Memory)',
    goGoroutinesLabel: 'Горутины (Goroutines)',
    goChannelLabel: 'Канал',
    goUnbufferedHint: 'Небуферизованный канал (cap 0) — прямое рандеву отправителя и получателя',
    concurrencyFeaturesLabel: 'Особенности модели',
    elCallStack: 'Call Stack (Стек вызовов)',
    elWebApis: 'Web APIs / Таймеры',
    elMicrotasks: 'Microtask Queue (Приоритет)',
    elMacrotasks: 'Macrotask Queue (Очередь задач)',
    elPyRunning: 'Текущая корутина (Running)',
    elPySelector: 'I/O Selector & Таймеры (_scheduled)',
    elPyReadyQueue: 'Ready Queue (loop._ready)',
    elPySuspended: 'Приостановленные задачи (await)',
    elEmpty: 'Пусто',
    arrayVisualizerTitle: 'Массивы и объекты',
    arrayVisualizerExpand: 'Развернуть визуализацию массивов',
    arrayVisualizerCollapse: 'Свернуть визуализацию массивов',
    modeGcBtn: 'Память и GC',
    stackHeapTitle: 'Ссылки Stack → Heap',
    scopeChainTitle: 'Scope Chain & Замыкания',
    scopeClosureRetained: 'Замыкание:',
    gcBadgeMarkSweep: 'GC: Mark-and-Sweep',
    gcBadgeRefCount: 'GC: RefCount + Cyclic',
    gcBadgeNone: 'Без GC (RAII / Ownership)',
    gcJsTab: 'JS / TS (V8 Mark-and-Sweep)',
    gcPythonTab: 'Python (CPython RefCount)',
    gcJsTitle: 'Стек vs Куча, Замыкания и V8 GC',
    gcPythonTitle: 'CPython Reference Counting & Cyclic GC',
    gcSupportedNote: 'Только языки с GC (без C++/Rust)',
    gcStackRoots: 'Стек вызовов (GC Roots)',
    gcHeapMemory: 'Куча (Heap Objects)',
    gcStatusActive: 'Активен',
    gcStatusMarked: 'Marked (Жив)',
    gcStatusUnreachable: 'Недостижим',
    gcStatusSwept: 'Освобождён',
    gcStatusClosureEnv: 'Closure Env',
  },
  en: {
    brandSub: 'Execution Graph · Variables · Big-O Complexity',
    loadExampleTitle: (title: string, lang: string) => `Load example: ${title} (${lang})`,
    languageAria: 'Select language',
    buildGraph: 'Build Graph',
    sourceCode: 'Source Code',
    modeRealJs: 'AST Interpreter',
    modeUniversal: 'Universal Simulator',
    timeShort: 'Time',
    spaceShort: 'Space',
    executionGraph: 'Execution Graph',
    graphStats: (nodes: number, edges: number) => `${nodes} nodes · ${edges} edges`,
    expandFunction: 'Expand function',
    collapseFunction: 'Collapse function',
    expandAllFunctions: 'Expand functions',
    collapseAllFunctions: 'Collapse functions',
    expandAllFunctionsTitle: 'Expand all functions',
    collapseAllFunctionsTitle: 'Collapse all functions',
    executionCountTitle: 'Execution count',
    fnComplexityTitle: (c: string) => `Function complexity: ${c}`,
    nodeComplexityTitle: (c: string) => `Node complexity: ${c}`,
    collapsedMeta: (count: number) => `Collapsed · ${count} nodes`,
    algorithmComplexity: 'Algorithm Complexity',
    timeLabel: 'Time',
    spaceLabel: 'Space',
    variablesStep: (step: number) => `Variables (Step ${step})`,
    noActiveVariables: 'No active variables at this step',
    consoleOutput: 'Console Output',
    noConsoleOutput: 'No output yet…',
    playbackReset: 'Reset to start',
    playbackPrev: 'Previous step',
    playbackPause: 'Pause',
    playbackPlay: 'Play step by step',
    playbackNext: 'Next step',
    playbackStep: 'Step',
    interfaceLanguageAria: 'Interface language',
    memoryUsage: 'Memory Usage',
    memoryTotal: 'Total',
    memoryPeak: 'Peak',
    memoryStack: 'Stack',
    memoryHeap: 'Heap',
    autoDetect: 'Auto-detect',
    complexityLogLoop: 'Logarithmic loop (halving range)',
    complexityNestedLoop: (depth: number) => `Nested loop (depth ${depth})`,
    complexityLinearLoop: 'Linear loop',
    complexityBuiltinSort: 'Built-in sort',
    complexityBranchingRecursion: (fnName: string) => `Branching recursion (${fnName})`,
    complexityBranchingRecursionReason: (fnName: string) =>
      `Branching recursion in ${fnName}() causes exponential O(2ⁿ) growth`,
    complexityLinearRecursion: (fnName: string) => `Linear recursion (${fnName})`,
    complexityLinearRecursionReason: (fnName: string) =>
      `Recursive call to ${fnName}() uses O(n) call stack`,
    complexityReasonO1: 'No loops or recursion — runs in constant time',
    complexityReasonOLogN: 'Search space is halved on each iteration',
    complexityReasonON: 'Single pass over data in a linear loop',
    complexityReasonONLogN: 'Sorting or combination of linear and logarithmic loops',
    complexityReasonON2: 'Nested loops (depth 2) — quadratic complexity',
    complexityReasonON3: 'Triple-nested loops — cubic complexity',
    complexityReasonO2N: 'Exponential call branching',
    engineProgramStart: 'Program start',
    engineProgramEnd: 'Program end',
    engineExecutionStart: 'Execution started',
    engineExecutionEnd: 'Execution completed',
    engineBreakLoop: 'break (exit loop)',
    engineLoopCheck: (condExpr: string, result: boolean) =>
      `Loop check: ${condExpr} → ${result}`,
    engineFunctionCall: (fnName: string, args: string) => `Call ${fnName}(${args})`,
    modeAnalyzerBtn: 'Code Analyzer',
    modeEventLoopBtn: 'Event Loop',
    eventLoopJsTab: 'JS / TS Event Loop',
    eventLoopPythonTab: 'Python asyncio',
    eventLoopPromisesTab: 'Promise Combinators',
    eventLoopThreadsTab: 'Threads & Deadlock',
    eventLoopGoTab: 'Go Channels',
    eventLoopExamplesLabel: 'Examples',
    eventLoopJsTitle: 'Event Loop Visualization (JS / TS)',
    eventLoopPythonTitle: 'Python asyncio Event Loop Internals',
    eventLoopPromisesTitle: 'Promise Combinators Timeline',
    eventLoopThreadsTitle: 'Threads, Race Condition, Mutex & Deadlock',
    eventLoopGoTitle: 'Go Goroutines & Channels',
    promiseTimelineAxis: 'Execution Timeline',
    threadsSectionLabel: 'Threads',
    mutexesSectionLabel: 'Mutexes (Locks)',
    mutexOwnerLabel: 'Owner',
    mutexFreeLabel: 'Unlocked',
    mutexQueueLabel: 'Wait queue',
    sharedMemoryLabel: 'Shared Memory',
    goGoroutinesLabel: 'Goroutines',
    goChannelLabel: 'Channel',
    goUnbufferedHint: 'Unbuffered channel (cap 0) — direct synchronous handoff between sender & receiver',
    concurrencyFeaturesLabel: 'Concurrency profile',
    elCallStack: 'Call Stack',
    elWebApis: 'Web APIs / Timers',
    elMicrotasks: 'Microtask Queue (High Priority)',
    elMacrotasks: 'Macrotask Queue (Callback Queue)',
    elPyRunning: 'Running Coroutine / Frame',
    elPySelector: 'I/O Selector & Timers (_scheduled)',
    elPyReadyQueue: 'Ready Queue (loop._ready)',
    elPySuspended: 'Suspended Tasks (await)',
    elEmpty: 'Empty',
    arrayVisualizerTitle: 'Arrays & Objects',
    arrayVisualizerExpand: 'Expand array visualizer',
    arrayVisualizerCollapse: 'Collapse array visualizer',
    modeGcBtn: 'Memory & GC',
    stackHeapTitle: 'Stack → Heap References',
    scopeChainTitle: 'Scope Chain & Closures',
    scopeClosureRetained: 'Closure:',
    gcBadgeMarkSweep: 'GC: Mark-and-Sweep',
    gcBadgeRefCount: 'GC: RefCount + Cyclic',
    gcBadgeNone: 'No GC (RAII / Ownership)',
    gcJsTab: 'JS / TS (V8 Mark-and-Sweep)',
    gcPythonTab: 'Python (CPython RefCount)',
    gcJsTitle: 'Stack vs Heap, Closures & V8 GC',
    gcPythonTitle: 'CPython Reference Counting & Cyclic GC',
    gcSupportedNote: 'GC languages only (excl. C++/Rust)',
    gcStackRoots: 'Call Stack (GC Roots)',
    gcHeapMemory: 'Heap Memory (Objects)',
    gcStatusActive: 'Active',
    gcStatusMarked: 'Marked (Alive)',
    gcStatusUnreachable: 'Unreachable',
    gcStatusSwept: 'Swept / Freed',
    gcStatusClosureEnv: 'Closure Env',
  },
} as const;

export type TranslationDict = (typeof translations)[Locale];

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TranslationDict;
}

const STORAGE_KEY = 'any-code-analyzer-locale';

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ru') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: translations[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
