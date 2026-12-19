import type { ResolvedLanguage } from './types';
import type { LocalizedText } from './eventLoopData';

// ============================================================================
// 1. PROMISE COMBINATORS (Timeline Visualization)
// ============================================================================

export type PromiseTrackStatus = 'pending' | 'fulfilled' | 'rejected';

export interface PromiseTrackState {
  id: string;
  label: string;
  /** Duration in ms when this promise settles */
  settleTimeMs: number;
  /** Current progress time in ms (0..maxTimeMs) */
  elapsedMs: number;
  status: PromiseTrackStatus;
  /** Result value or error reason once settled */
  value?: string;
  /** True if the combinator already settled and ignores this promise */
  ignored?: boolean;
}

export interface PromiseCombinatorStep {
  line: number;
  timeMs: number;
  maxTimeMs: number;
  phase: 'running' | 'settled-fulfilled' | 'settled-rejected';
  statusLabel: LocalizedText;
  explanation: LocalizedText;
  tracks: PromiseTrackState[];
  combinatorState: {
    status: PromiseTrackStatus;
    result?: string;
    settledAtMs?: number;
  };
  consoleOutput: string[];
}

export interface PromiseCombinatorExample {
  id: string;
  title: LocalizedText;
  badge: string;
  description: LocalizedText;
  language: ResolvedLanguage;
  code: string;
  steps: PromiseCombinatorStep[];
}

export const PROMISE_COMBINATOR_EXAMPLES: PromiseCombinatorExample[] = [
  {
    id: 'promise-all-success',
    title: { ru: 'Promise.all (Успех и Fail-Fast)', en: 'Promise.all (Fail-Fast)' },
    badge: 'Promise.all',
    description: {
      ru: 'Promise.all ждёт выполнения всех промисов, но при первом же reject немедленно отклоняется (fail-fast), не дожидаясь остальных.',
      en: 'Promise.all waits for all promises to fulfill, but rejects immediately (fail-fast) on the first rejection without waiting for others.',
    },
    language: 'javascript',
    code: `const p1 = delay(100, 'User');
const p2 = rejectAfter(200, 'NetworkError');
const p3 = delay(350, 'Posts');

Promise.all([p1, p2, p3])
  .then((res) => console.log('All:', res))
  .catch((err) => console.log('Rejected:', err));`,
    steps: [
      {
        line: 5,
        timeMs: 0,
        maxTimeMs: 400,
        phase: 'running',
        statusLabel: { ru: 't = 0ms · Запуск всех промисов', en: 't = 0ms · All promises started' },
        explanation: {
          ru: 'p1 (100ms), p2 (200ms, ошибка) и p3 (350ms) запускаются параллельно. Promise.all переходит в состояние pending.',
          en: 'p1 (100ms), p2 (200ms, error), and p3 (350ms) start concurrently. Promise.all is now pending.',
        },
        tracks: [
          { id: 'p1', label: 'p1 (User)', settleTimeMs: 100, elapsedMs: 0, status: 'pending' },
          { id: 'p2', label: 'p2 (Auth)', settleTimeMs: 200, elapsedMs: 0, status: 'pending' },
          { id: 'p3', label: 'p3 (Posts)', settleTimeMs: 350, elapsedMs: 0, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 1,
        timeMs: 100,
        maxTimeMs: 400,
        phase: 'running',
        statusLabel: { ru: 't = 100ms · p1 выполнен', en: 't = 100ms · p1 fulfilled' },
        explanation: {
          ru: 'p1 успешно завершается со значением "User". Promise.all сохраняет результат и продолжает ждать p2 и p3.',
          en: 'p1 fulfills with "User". Promise.all stores the result and keeps waiting for p2 and p3.',
        },
        tracks: [
          { id: 'p1', label: 'p1 (User)', settleTimeMs: 100, elapsedMs: 100, status: 'fulfilled', value: '"User"' },
          { id: 'p2', label: 'p2 (Auth)', settleTimeMs: 200, elapsedMs: 100, status: 'pending' },
          { id: 'p3', label: 'p3 (Posts)', settleTimeMs: 350, elapsedMs: 100, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 7,
        timeMs: 200,
        maxTimeMs: 400,
        phase: 'settled-rejected',
        statusLabel: { ru: 't = 200ms · Fail-Fast Reject!', en: 't = 200ms · Fail-Fast Reject!' },
        explanation: {
          ru: 'p2 отклоняется с "NetworkError". Promise.all немедленно отклоняется (fail-fast), вызывая .catch(), не дожидаясь p3!',
          en: 'p2 rejects with "NetworkError". Promise.all rejects immediately (fail-fast) and triggers .catch() without waiting for p3!',
        },
        tracks: [
          { id: 'p1', label: 'p1 (User)', settleTimeMs: 100, elapsedMs: 100, status: 'fulfilled', value: '"User"' },
          { id: 'p2', label: 'p2 (Auth)', settleTimeMs: 200, elapsedMs: 200, status: 'rejected', value: 'NetworkError' },
          { id: 'p3', label: 'p3 (Posts)', settleTimeMs: 350, elapsedMs: 200, status: 'pending', ignored: true },
        ],
        combinatorState: { status: 'rejected', result: 'NetworkError', settledAtMs: 200 },
        consoleOutput: ['Rejected: NetworkError'],
      },
      {
        line: 3,
        timeMs: 350,
        maxTimeMs: 400,
        phase: 'settled-rejected',
        statusLabel: { ru: 't = 350ms · p3 завершается в фоне', en: 't = 350ms · p3 finishes in background' },
        explanation: {
          ru: 'p3 всё ещё дорабатывает в фоне и завершается в 350ms, но его результат уже игнорируется — Promise.all завершён ранее.',
          en: 'p3 still finishes in the background at 350ms, but its result is ignored because Promise.all already settled.',
        },
        tracks: [
          { id: 'p1', label: 'p1 (User)', settleTimeMs: 100, elapsedMs: 100, status: 'fulfilled', value: '"User"' },
          { id: 'p2', label: 'p2 (Auth)', settleTimeMs: 200, elapsedMs: 200, status: 'rejected', value: 'NetworkError' },
          { id: 'p3', label: 'p3 (Posts)', settleTimeMs: 350, elapsedMs: 350, status: 'fulfilled', value: '"Posts"', ignored: true },
        ],
        combinatorState: { status: 'rejected', result: 'NetworkError', settledAtMs: 200 },
        consoleOutput: ['Rejected: NetworkError'],
      },
    ],
  },
  {
    id: 'promise-race',
    title: { ru: 'Promise.race (Таймаут)', en: 'Promise.race (Timeout)' },
    badge: 'Promise.race',
    description: {
      ru: 'Promise.race завершается с результатом или ошибкой самого первого завершившегося промиса. Часто используется для таймаутов.',
      en: 'Promise.race settles with the outcome (fulfill or reject) of the very first promise to settle. Commonly used for timeouts.',
    },
    language: 'javascript',
    code: `const fetchApi = delay(300, '200 OK');
const timeout = rejectAfter(150, 'TimeoutError');

Promise.race([fetchApi, timeout])
  .then((res) => console.log('Winner:', res))
  .catch((err) => console.log('Race failed:', err));`,
    steps: [
      {
        line: 4,
        timeMs: 0,
        maxTimeMs: 350,
        phase: 'running',
        statusLabel: { ru: 't = 0ms · Гонка запущена', en: 't = 0ms · Race started' },
        explanation: {
          ru: 'Запущены fetchApi (300ms) и timeout (150ms). Кто финиширует первым, тот определит исход Promise.race.',
          en: 'fetchApi (300ms) and timeout (150ms) start together. Whichever settles first determines the Promise.race outcome.',
        },
        tracks: [
          { id: 'p1', label: 'fetchApi', settleTimeMs: 300, elapsedMs: 0, status: 'pending' },
          { id: 'p2', label: 'timeout', settleTimeMs: 150, elapsedMs: 0, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 6,
        timeMs: 150,
        maxTimeMs: 350,
        phase: 'settled-rejected',
        statusLabel: { ru: 't = 150ms · timeout финишировал первым', en: 't = 150ms · timeout settled first' },
        explanation: {
          ru: 'timeout отклоняется первым на 150ms. Promise.race немедленно переходит в rejected с "TimeoutError".',
          en: 'timeout rejects first at 150ms. Promise.race immediately settles as rejected with "TimeoutError".',
        },
        tracks: [
          { id: 'p1', label: 'fetchApi', settleTimeMs: 300, elapsedMs: 150, status: 'pending', ignored: true },
          { id: 'p2', label: 'timeout', settleTimeMs: 150, elapsedMs: 150, status: 'rejected', value: 'TimeoutError' },
        ],
        combinatorState: { status: 'rejected', result: 'TimeoutError', settledAtMs: 150 },
        consoleOutput: ['Race failed: TimeoutError'],
      },
      {
        line: 1,
        timeMs: 300,
        maxTimeMs: 350,
        phase: 'settled-rejected',
        statusLabel: { ru: 't = 300ms · fetchApi опоздал', en: 't = 300ms · fetchApi arrived late' },
        explanation: {
          ru: 'fetchApi успешно завершается на 300ms, но гонка уже проиграна — его значение игнорируется.',
          en: 'fetchApi fulfills at 300ms, but the race is already over — its value is ignored.',
        },
        tracks: [
          { id: 'p1', label: 'fetchApi', settleTimeMs: 300, elapsedMs: 300, status: 'fulfilled', value: '"200 OK"', ignored: true },
          { id: 'p2', label: 'timeout', settleTimeMs: 150, elapsedMs: 150, status: 'rejected', value: 'TimeoutError' },
        ],
        combinatorState: { status: 'rejected', result: 'TimeoutError', settledAtMs: 150 },
        consoleOutput: ['Race failed: TimeoutError'],
      },
    ],
  },
  {
    id: 'promise-any',
    title: { ru: 'Promise.any (Первый успех)', en: 'Promise.any (First Fulfilled)' },
    badge: 'Promise.any',
    description: {
      ru: 'Promise.any игнорирует ошибки и ждёт первого УСПЕШНОГО промиса (идеально для резервных зеркал/CDN). Отклоняется с AggregateError только если упали все.',
      en: 'Promise.any ignores rejections and resolves with the first FULFILLED promise (great for redundant mirrors/CDNs). Only rejects with AggregateError if all fail.',
    },
    language: 'javascript',
    code: `const mirror1 = rejectAfter(100, '503 Down');
const mirror2 = delay(220, 'Data from EU');
const mirror3 = delay(340, 'Data from US');

Promise.any([mirror1, mirror2, mirror3])
  .then((data) => console.log('Fastest OK:', data));`,
    steps: [
      {
        line: 5,
        timeMs: 0,
        maxTimeMs: 400,
        phase: 'running',
        statusLabel: { ru: 't = 0ms · Запрос к 3 зеркалам', en: 't = 0ms · Querying 3 mirrors' },
        explanation: {
          ru: 'Все 3 зеркала запущены одновременно. Promise.any ждёт первого успешного ответа.',
          en: 'All 3 mirrors are queried concurrently. Promise.any waits for the first fulfilled response.',
        },
        tracks: [
          { id: 'p1', label: 'mirror1', settleTimeMs: 100, elapsedMs: 0, status: 'pending' },
          { id: 'p2', label: 'mirror2', settleTimeMs: 220, elapsedMs: 0, status: 'pending' },
          { id: 'p3', label: 'mirror3', settleTimeMs: 340, elapsedMs: 0, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 1,
        timeMs: 100,
        maxTimeMs: 400,
        phase: 'running',
        statusLabel: { ru: 't = 100ms · mirror1 упал (игнорируем)', en: 't = 100ms · mirror1 failed (ignored)' },
        explanation: {
          ru: 'mirror1 вернул ошибку 503, но Promise.any НЕ падает — он ждёт, пока хотя бы один промис выполнится успешно.',
          en: 'mirror1 rejected with 503, but Promise.any does NOT reject — it keeps waiting for the first fulfillment.',
        },
        tracks: [
          { id: 'p1', label: 'mirror1', settleTimeMs: 100, elapsedMs: 100, status: 'rejected', value: '503 Down' },
          { id: 'p2', label: 'mirror2', settleTimeMs: 220, elapsedMs: 100, status: 'pending' },
          { id: 'p3', label: 'mirror3', settleTimeMs: 340, elapsedMs: 100, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 6,
        timeMs: 220,
        maxTimeMs: 400,
        phase: 'settled-fulfilled',
        statusLabel: { ru: 't = 220ms · mirror2 победил!', en: 't = 220ms · mirror2 won!' },
        explanation: {
          ru: 'mirror2 успешно вернул "Data from EU". Promise.any мгновенно резолвится этим значением, игнорируя mirror3.',
          en: 'mirror2 fulfills with "Data from EU". Promise.any immediately resolves with it, ignoring mirror3.',
        },
        tracks: [
          { id: 'p1', label: 'mirror1', settleTimeMs: 100, elapsedMs: 100, status: 'rejected', value: '503 Down' },
          { id: 'p2', label: 'mirror2', settleTimeMs: 220, elapsedMs: 220, status: 'fulfilled', value: '"Data from EU"' },
          { id: 'p3', label: 'mirror3', settleTimeMs: 340, elapsedMs: 220, status: 'pending', ignored: true },
        ],
        combinatorState: { status: 'fulfilled', result: '"Data from EU"', settledAtMs: 220 },
        consoleOutput: ['Fastest OK: Data from EU'],
      },
    ],
  },
  {
    id: 'promise-allsettled',
    title: { ru: 'Promise.allSettled (Ждёт всех)', en: 'Promise.allSettled (Wait for All)' },
    badge: 'Promise.allSettled',
    description: {
      ru: 'Promise.allSettled никогда не отклоняется — он дожидается завершения каждого промиса и возвращает массив статусов {status, value/reason}.',
      en: 'Promise.allSettled never rejects — it waits for every promise to settle and returns an array of {status, value/reason} descriptors.',
    },
    language: 'javascript',
    code: `const p1 = delay(100, 'OK-1');
const p2 = rejectAfter(180, 'Err-2');
const p3 = delay(300, 'OK-3');

Promise.allSettled([p1, p2, p3])
  .then((results) => console.log(results));`,
    steps: [
      {
        line: 5,
        timeMs: 0,
        maxTimeMs: 350,
        phase: 'running',
        statusLabel: { ru: 't = 0ms · Ожидание всех промисов', en: 't = 0ms · Waiting for all promises' },
        explanation: {
          ru: 'Запущены p1, p2 и p3. Promise.allSettled соберёт итог по каждому, независимо от успеха или ошибки.',
          en: 'p1, p2, and p3 start running. Promise.allSettled will collect every outcome regardless of fulfill or reject.',
        },
        tracks: [
          { id: 'p1', label: 'p1', settleTimeMs: 100, elapsedMs: 0, status: 'pending' },
          { id: 'p2', label: 'p2', settleTimeMs: 180, elapsedMs: 0, status: 'pending' },
          { id: 'p3', label: 'p3', settleTimeMs: 300, elapsedMs: 0, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 2,
        timeMs: 180,
        maxTimeMs: 350,
        phase: 'running',
        statusLabel: { ru: 't = 180ms · p1 успешен, p2 упал', en: 't = 180ms · p1 fulfilled, p2 rejected' },
        explanation: {
          ru: 'p1 завершился успешно (100ms), p2 отклонён (180ms). В отличие от Promise.all, комбинатор продолжает ждать p3.',
          en: 'p1 fulfilled (100ms), p2 rejected (180ms). Unlike Promise.all, allSettled keeps waiting for p3.',
        },
        tracks: [
          { id: 'p1', label: 'p1', settleTimeMs: 100, elapsedMs: 100, status: 'fulfilled', value: '"OK-1"' },
          { id: 'p2', label: 'p2', settleTimeMs: 180, elapsedMs: 180, status: 'rejected', value: 'Err-2' },
          { id: 'p3', label: 'p3', settleTimeMs: 300, elapsedMs: 180, status: 'pending' },
        ],
        combinatorState: { status: 'pending' },
        consoleOutput: [],
      },
      {
        line: 6,
        timeMs: 300,
        maxTimeMs: 350,
        phase: 'settled-fulfilled',
        statusLabel: { ru: 't = 300ms · Все завершены!', en: 't = 300ms · All settled!' },
        explanation: {
          ru: 'p3 завершился на 300ms. Promise.allSettled резолвится массивом всех 3 результатов.',
          en: 'p3 settled at 300ms. Promise.allSettled fulfills with the array of all 3 result descriptors.',
        },
        tracks: [
          { id: 'p1', label: 'p1', settleTimeMs: 100, elapsedMs: 100, status: 'fulfilled', value: '"OK-1"' },
          { id: 'p2', label: 'p2', settleTimeMs: 180, elapsedMs: 180, status: 'rejected', value: 'Err-2' },
          { id: 'p3', label: 'p3', settleTimeMs: 300, elapsedMs: 300, status: 'fulfilled', value: '"OK-3"' },
        ],
        combinatorState: {
          status: 'fulfilled',
          result: '[fulfilled("OK-1"), rejected("Err-2"), fulfilled("OK-3")]',
          settledAtMs: 300,
        },
        consoleOutput: ['[{status:"fulfilled", value:"OK-1"}, {status:"rejected", reason:"Err-2"}, {status:"fulfilled", value:"OK-3"}]'],
      },
    ],
  },
];

// ============================================================================
// 2. THREADS, RACE CONDITION & DEADLOCK
// ============================================================================

export type ThreadStatus = 'running' | 'waiting' | 'blocked' | 'deadlocked' | 'done';

export interface ThreadState {
  id: string;
  name: string;
  status: ThreadStatus;
  currentOp: string;
  localRegs: Record<string, string>;
  holdingLocks: string[];
  waitingForLock?: string;
}

export interface MutexState {
  id: string;
  name: string;
  owner: string | null;
  waitQueue: string[];
}

export interface SharedResourceState {
  name: string;
  value: string;
  corrupted?: boolean;
  highlight?: boolean;
}

export interface ThreadStep {
  line: number;
  statusLabel: LocalizedText;
  explanation: LocalizedText;
  alert?: { kind: 'race' | 'deadlock' | 'safe'; text: LocalizedText };
  threads: ThreadState[];
  mutexes: MutexState[];
  sharedResources: SharedResourceState[];
  consoleOutput: string[];
}

export interface ThreadExample {
  id: string;
  title: LocalizedText;
  badge: string;
  description: LocalizedText;
  language: ResolvedLanguage;
  code: string;
  steps: ThreadStep[];
}

export const THREAD_EXAMPLES: ThreadExample[] = [
  {
    id: 'race-condition',
    title: { ru: 'Race Condition (Lost Update)', en: 'Race Condition (Lost Update)' },
    badge: 'Race Condition',
    description: {
      ru: 'Два потока одновременно выполняют counter++ без мьютекса. Операция не атомарна (READ → ADD → WRITE), поэтому одно обновление теряется.',
      en: 'Two threads execute counter++ concurrently without a mutex. Because READ → ADD → WRITE is non-atomic, one increment is lost.',
    },
    language: 'python',
    code: `counter = 0

def increment():
  # Non-atomic: READ -> ADD -> WRITE
  reg = counter
  reg = reg + 1
  counter = reg

# Thread A and Thread B both run increment()`,
    steps: [
      {
        line: 1,
        statusLabel: { ru: 'Начальное состояние', en: 'Initial state' },
        explanation: {
          ru: 'Общая переменная counter = 0. Потоки A и B готовы выполнить increment() без блокировок.',
          en: 'Shared variable counter = 0. Thread A and Thread B are ready to run increment() without locks.',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'running', currentOp: 'Ready', localRegs: {}, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'waiting', currentOp: 'Ready', localRegs: {}, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '0' }],
        consoleOutput: [],
      },
      {
        line: 5,
        statusLabel: { ru: 'Thread A читает counter', en: 'Thread A reads counter' },
        explanation: {
          ru: 'Thread A читает counter (0) в свой локальный регистр reg = 0. В этот момент планировщик ОС переключает контекст на Thread B!',
          en: 'Thread A reads counter (0) into its local register reg = 0. The OS scheduler then preempts Thread A and switches to Thread B!',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'waiting', currentOp: 'Preempted after READ', localRegs: { reg: '0' }, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'running', currentOp: 'Scheduled', localRegs: {}, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '0', highlight: true }],
        consoleOutput: [],
      },
      {
        line: 5,
        statusLabel: { ru: 'Thread B тоже читает 0!', en: 'Thread B also reads 0!' },
        explanation: {
          ru: 'Thread B читает устаревшее значение counter = 0, увеличивает свой reg до 1 и записывает counter = 1.',
          en: 'Thread B reads the stale value counter = 0, increments its reg to 1, and writes counter = 1.',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'waiting', currentOp: 'Stale reg = 0', localRegs: { reg: '0' }, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'done', currentOp: 'WRITE counter = 1', localRegs: { reg: '1' }, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '1', highlight: true }],
        consoleOutput: ['Thread B wrote counter = 1'],
      },
      {
        line: 7,
        statusLabel: { ru: 'Race Condition: потерянное обновление!', en: 'Race Condition: Lost Update!' },
        explanation: {
          ru: 'Thread A просыпается со старым reg = 0, прибавляет 1 и перезаписывает counter = 1. Итог: 1 вместо ожидаемых 2!',
          en: 'Thread A resumes with stale reg = 0, adds 1, and overwrites counter = 1. Final value is 1 instead of 2!',
        },
        alert: {
          kind: 'race',
          text: {
            ru: 'RACE CONDITION: Ожидалось counter = 2, но получено 1 (Lost Update)',
            en: 'RACE CONDITION: Expected counter = 2, got 1 (Lost Update)',
          },
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'done', currentOp: 'WRITE counter = 1 (overwrite!)', localRegs: { reg: '1' }, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'done', currentOp: 'Done', localRegs: { reg: '1' }, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '1 (expected 2!)', corrupted: true }],
        consoleOutput: ['Thread B wrote counter = 1', 'Thread A wrote counter = 1 (Lost Update!)'],
      },
    ],
  },
  {
    id: 'mutex-safe',
    title: { ru: 'Мьютекс (Защита ресурса)', en: 'Mutex (Safe Lock)' },
    badge: 'Mutex Fix',
    description: {
      ru: 'Мьютекс гарантирует взаимное исключение: пока Thread A внутри критической секции, Thread B блокируется и ждёт освобождения.',
      en: 'A mutex enforces mutual exclusion: while Thread A is in the critical section, Thread B blocks until the lock is released.',
    },
    language: 'python',
    code: `counter = 0
mutex = Lock()

def safe_increment():
  mutex.acquire()
  reg = counter
  counter = reg + 1
  mutex.release()`,
    steps: [
      {
        line: 5,
        statusLabel: { ru: 'Thread A захватывает мьютекс', en: 'Thread A acquires mutex' },
        explanation: {
          ru: 'Thread A вызывает mutex.acquire() и становится владельцем замка. Теперь только он может менять counter.',
          en: 'Thread A calls mutex.acquire() and becomes the lock owner. Only Thread A can access counter now.',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'running', currentOp: 'mutex.acquire() -> OK', localRegs: {}, holdingLocks: ['mutex'] },
          { id: 'tB', name: 'Thread B', status: 'waiting', currentOp: 'Ready', localRegs: {}, holdingLocks: [] },
        ],
        mutexes: [{ id: 'm1', name: 'mutex', owner: 'Thread A', waitQueue: [] }],
        sharedResources: [{ name: 'counter', value: '0' }],
        consoleOutput: [],
      },
      {
        line: 5,
        statusLabel: { ru: 'Thread B заблокирован на мьютексе', en: 'Thread B blocks on mutex' },
        explanation: {
          ru: 'Thread B пытается захватить mutex, но он занят Thread A. Thread B переходит в состояние BLOCKED в очереди ожидания.',
          en: 'Thread B tries to acquire mutex, but Thread A holds it. Thread B transitions to BLOCKED in the wait queue.',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'running', currentOp: 'READ counter (0) -> ADD -> 1', localRegs: { reg: '0' }, holdingLocks: ['mutex'] },
          { id: 'tB', name: 'Thread B', status: 'blocked', currentOp: 'Waiting for mutex...', localRegs: {}, holdingLocks: [], waitingForLock: 'mutex' },
        ],
        mutexes: [{ id: 'm1', name: 'mutex', owner: 'Thread A', waitQueue: ['Thread B'] }],
        sharedResources: [{ name: 'counter', value: '0', highlight: true }],
        consoleOutput: [],
      },
      {
        line: 8,
        statusLabel: { ru: 'Thread A освобождает мьютекс', en: 'Thread A releases mutex' },
        explanation: {
          ru: 'Thread A записывает counter = 1 и вызывает mutex.release(). Планировщик будит Thread B и передаёт ему мьютекс.',
          en: 'Thread A writes counter = 1 and calls mutex.release(). Thread B wakes up and acquires the mutex.',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'done', currentOp: 'mutex.release() -> Done', localRegs: { reg: '0' }, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'running', currentOp: 'mutex.acquire() -> OK', localRegs: {}, holdingLocks: ['mutex'] },
        ],
        mutexes: [{ id: 'm1', name: 'mutex', owner: 'Thread B', waitQueue: [] }],
        sharedResources: [{ name: 'counter', value: '1', highlight: true }],
        consoleOutput: ['Thread A: counter = 1'],
      },
      {
        line: 8,
        statusLabel: { ru: 'Корректный итог: counter = 2', en: 'Correct result: counter = 2' },
        explanation: {
          ru: 'Thread B читает актуальное значение 1, записывает 2 и освобождает мьютекс. Состояния гонки нет!',
          en: 'Thread B reads the fresh value 1, writes 2, and releases the mutex. No race condition!',
        },
        alert: {
          kind: 'safe',
          text: {
            ru: 'SAFE: Оба инкремента выполнены атомарно, counter = 2',
            en: 'SAFE: Both increments completed atomically, counter = 2',
          },
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'done', currentOp: 'Done', localRegs: { reg: '0' }, holdingLocks: [] },
          { id: 'tB', name: 'Thread B', status: 'done', currentOp: 'mutex.release() -> Done', localRegs: { reg: '1' }, holdingLocks: [] },
        ],
        mutexes: [{ id: 'm1', name: 'mutex', owner: null, waitQueue: [] }],
        sharedResources: [{ name: 'counter', value: '2' }],
        consoleOutput: ['Thread A: counter = 1', 'Thread B: counter = 2'],
      },
    ],
  },
  {
    id: 'deadlock-abba',
    title: { ru: 'Deadlock (Взаимная блокировка)', en: 'Deadlock (AB-BA Lock)' },
    badge: 'Deadlock',
    description: {
      ru: 'Поток A захватывает Lock 1 и ждёт Lock 2, а Поток B захватывает Lock 2 и ждёт Lock 1. Оба потока зависают навсегда.',
      en: 'Thread A holds Lock 1 and waits for Lock 2, while Thread B holds Lock 2 and waits for Lock 1. Both threads hang forever.',
    },
    language: 'python',
    code: `# Thread A:                # Thread B:
lock1.acquire()            lock2.acquire()
# ... work ...             # ... work ...
lock2.acquire()  # WAITS!  lock1.acquire()  # WAITS!
transfer(acc1, acc2)       transfer(acc2, acc1)`,
    steps: [
      {
        line: 2,
        statusLabel: { ru: 'Thread A захватывает Lock 1', en: 'Thread A acquires Lock 1' },
        explanation: {
          ru: 'Thread A успешно захватывает lock1 (Account 1).',
          en: 'Thread A successfully acquires lock1 (Account 1).',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'running', currentOp: 'lock1.acquire() -> OK', localRegs: {}, holdingLocks: ['lock1'] },
          { id: 'tB', name: 'Thread B', status: 'waiting', currentOp: 'Ready', localRegs: {}, holdingLocks: [] },
        ],
        mutexes: [
          { id: 'l1', name: 'lock1', owner: 'Thread A', waitQueue: [] },
          { id: 'l2', name: 'lock2', owner: null, waitQueue: [] },
        ],
        sharedResources: [
          { name: 'Account 1', value: '$1000' },
          { name: 'Account 2', value: '$1000' },
        ],
        consoleOutput: ['Thread A acquired lock1'],
      },
      {
        line: 2,
        statusLabel: { ru: 'Thread B захватывает Lock 2', en: 'Thread B acquires Lock 2' },
        explanation: {
          ru: 'Параллельно Thread B захватывает lock2 (Account 2). Пока блокировки нет, но порядок захвата противоположный!',
          en: 'Concurrently, Thread B acquires lock2 (Account 2). No deadlock yet, but the lock acquisition order is inverted!',
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'running', currentOp: 'Holds lock1', localRegs: {}, holdingLocks: ['lock1'] },
          { id: 'tB', name: 'Thread B', status: 'running', currentOp: 'lock2.acquire() -> OK', localRegs: {}, holdingLocks: ['lock2'] },
        ],
        mutexes: [
          { id: 'l1', name: 'lock1', owner: 'Thread A', waitQueue: [] },
          { id: 'l2', name: 'lock2', owner: 'Thread B', waitQueue: [] },
        ],
        sharedResources: [
          { name: 'Account 1', value: '$1000' },
          { name: 'Account 2', value: '$1000' },
        ],
        consoleOutput: ['Thread A acquired lock1', 'Thread B acquired lock2'],
      },
      {
        line: 4,
        statusLabel: { ru: 'DEADLOCK: циклическое ожидание!', en: 'DEADLOCK: Circular Wait!' },
        explanation: {
          ru: 'Thread A ждёт lock2 (у Thread B), а Thread B ждёт lock1 (у Thread A). Никто не освободит свой замок — взаимная блокировка!',
          en: 'Thread A waits for lock2 (held by B), while Thread B waits for lock1 (held by A). Neither can release — permanent deadlock!',
        },
        alert: {
          kind: 'deadlock',
          text: {
            ru: 'DEADLOCK: Thread A → lock2 → Thread B → lock1 → Thread A (решение: единый порядок захвата lock1 → lock2)',
            en: 'DEADLOCK: Thread A → lock2 → Thread B → lock1 → Thread A (Fix: always acquire locks in the same global order)',
          },
        },
        threads: [
          { id: 'tA', name: 'Thread A', status: 'deadlocked', currentOp: 'BLOCKED on lock2', localRegs: {}, holdingLocks: ['lock1'], waitingForLock: 'lock2' },
          { id: 'tB', name: 'Thread B', status: 'deadlocked', currentOp: 'BLOCKED on lock1', localRegs: {}, holdingLocks: ['lock2'], waitingForLock: 'lock1' },
        ],
        mutexes: [
          { id: 'l1', name: 'lock1', owner: 'Thread A', waitQueue: ['Thread B'] },
          { id: 'l2', name: 'lock2', owner: 'Thread B', waitQueue: ['Thread A'] },
        ],
        sharedResources: [
          { name: 'Account 1', value: '$1000 (locked)', corrupted: true },
          { name: 'Account 2', value: '$1000 (locked)', corrupted: true },
        ],
        consoleOutput: ['Thread A acquired lock1', 'Thread B acquired lock2', 'FATAL: Deadlock detected!'],
      },
    ],
  },
];

// ============================================================================
// 3. GO GOROUTINES & CHANNELS
// ============================================================================

export type GoroutineStatus = 'running' | 'blocked-send' | 'blocked-recv' | 'done';

export interface GoroutineState {
  id: string;
  name: string;
  status: GoroutineStatus;
  action: string;
  pendingValue?: string;
}

export interface ChannelState {
  name: string;
  capacity: number; // 0 = unbuffered
  buffer: string[];
  /** Active transfer animation/label for unbuffered handoff */
  handoff?: { from: string; to: string; value: string };
}

export interface GoChannelStep {
  line: number;
  statusLabel: LocalizedText;
  explanation: LocalizedText;
  goroutines: GoroutineState[];
  channel: ChannelState;
  consoleOutput: string[];
}

export interface GoChannelExample {
  id: string;
  title: LocalizedText;
  badge: string;
  description: LocalizedText;
  language: ResolvedLanguage;
  code: string;
  steps: GoChannelStep[];
}

export const GO_CHANNEL_EXAMPLES: GoChannelExample[] = [
  {
    id: 'go-unbuffered',
    title: { ru: 'Небуферизованный канал (Handoff)', en: 'Unbuffered Channel (Handoff)' },
    badge: 'chan int (cap 0)',
    description: {
      ru: 'Небуферизованный канал (capacity = 0) синхронизирует горутины: отправка ch <- v блокируется, пока другая горутина не выполнит <-ch.',
      en: 'An unbuffered channel (capacity = 0) synchronizes goroutines: sending ch <- v blocks until another goroutine receives with <-ch.',
    },
    language: 'go',
    code: `ch := make(chan int) // unbuffered

go func() {
  ch <- 42           // blocks until main receives
  fmt.Println("Sent 42")
}()

val := <-ch          // synchronous handoff!
fmt.Println("Got:", val)`,
    steps: [
      {
        line: 1,
        statusLabel: { ru: 'Создание канала и запуск горутины', en: 'Channel created & goroutine spawned' },
        explanation: {
          ru: 'main создаёт небуферизованный канал ch (ёмкость 0) и запускает фоновую горутину worker.',
          en: 'main creates an unbuffered channel ch (capacity 0) and spawns a worker goroutine.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: 'go worker()' },
          { id: 'g-w1', name: 'worker', status: 'running', action: 'Started' },
        ],
        channel: { name: 'ch (unbuffered)', capacity: 0, buffer: [] },
        consoleOutput: [],
      },
      {
        line: 4,
        statusLabel: { ru: 'worker заблокирован на отправке', en: 'worker blocks on send' },
        explanation: {
          ru: 'worker выполняет ch <- 42. Так как буфера нет и получатель ещё не готов, горутина worker паркуется (BLOCKED SEND).',
          en: 'worker executes ch <- 42. Because capacity is 0 and no receiver is waiting yet, worker parks in BLOCKED SEND.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: 'Approaching <-ch' },
          { id: 'g-w1', name: 'worker', status: 'blocked-send', action: 'ch <- 42 (waiting)', pendingValue: '42' },
        ],
        channel: { name: 'ch (unbuffered)', capacity: 0, buffer: [] },
        consoleOutput: [],
      },
      {
        line: 8,
        statusLabel: { ru: 'Синхронное рандеву (Handoff)', en: 'Synchronous Handoff!' },
        explanation: {
          ru: 'main вызывает <-ch. Происходит прямая передача значения 42 от worker к main! Обе горутины разблокируются.',
          en: 'main calls <-ch. Value 42 is handed off directly from worker to main! Both goroutines become runnable.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: 'val := <-ch (got 42)' },
          { id: 'g-w1', name: 'worker', status: 'running', action: 'Unblocked!' },
        ],
        channel: {
          name: 'ch (unbuffered)',
          capacity: 0,
          buffer: [],
          handoff: { from: 'worker', to: 'main()', value: '42' },
        },
        consoleOutput: [],
      },
      {
        line: 9,
        statusLabel: { ru: 'Обе горутины завершены', en: 'Both goroutines finished' },
        explanation: {
          ru: 'Обе горутины печатают результаты и завершаются.',
          en: 'Both goroutines print their output and complete.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'done', action: 'fmt.Println("Got:", 42)' },
          { id: 'g-w1', name: 'worker', status: 'done', action: 'fmt.Println("Sent 42")' },
        ],
        channel: { name: 'ch (unbuffered)', capacity: 0, buffer: [] },
        consoleOutput: ['Sent 42', 'Got: 42'],
      },
    ],
  },
  {
    id: 'go-buffered',
    title: { ru: 'Буферизованный канал (Backpressure)', en: 'Buffered Channel (Backpressure)' },
    badge: 'chan int (cap 2)',
    description: {
      ru: 'Буферизованный канал позволяет отправлять без блокировки, пока буфер не заполнен. При заполнении отправитель блокируется до первого чтения.',
      en: 'A buffered channel allows non-blocking sends until the buffer is full. Once full, the sender blocks until a receiver frees a slot.',
    },
    language: 'go',
    code: `ch := make(chan string, 2) // buffer size 2

go func() {
  ch <- "A" // non-blocking (1/2)
  ch <- "B" // non-blocking (2/2)
  ch <- "C" // BLOCKS! buffer full
}()

fmt.Println(<-ch) // reads "A", unblocks sender!
fmt.Println(<-ch) // reads "B"
fmt.Println(<-ch) // reads "C"`,
    steps: [
      {
        line: 4,
        statusLabel: { ru: 'Отправка "A" и "B" в буфер', en: 'Sending "A" & "B" into buffer' },
        explanation: {
          ru: 'producer отправляет "A" и "B". Оба значения помещаются в буфер (2/2) без блокировки горутины.',
          en: 'producer sends "A" and "B". Both fit in the buffer (2/2) without blocking the goroutine.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: 'Doing other work...' },
          { id: 'g-p', name: 'producer', status: 'running', action: 'Sent "A", "B"' },
        ],
        channel: { name: 'ch (cap 2)', capacity: 2, buffer: ['"A"', '"B"'] },
        consoleOutput: [],
      },
      {
        line: 6,
        statusLabel: { ru: 'Буфер полон — Backpressure!', en: 'Buffer full — Backpressure!' },
        explanation: {
          ru: 'producer пытается отправить "C", но буфер полон (2/2). Горутина producer блокируется до освобождения слота.',
          en: 'producer tries to send "C", but the buffer is full (2/2). producer blocks until a slot frees up.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: 'Ready to read <-ch' },
          { id: 'g-p', name: 'producer', status: 'blocked-send', action: 'ch <- "C" (buffer full)', pendingValue: '"C"' },
        ],
        channel: { name: 'ch (cap 2)', capacity: 2, buffer: ['"A"', '"B"'] },
        consoleOutput: [],
      },
      {
        line: 9,
        statusLabel: { ru: 'main читает "A", "C" входит в буфер', en: 'main reads "A", "C" enters buffer' },
        explanation: {
          ru: 'main забирает "A" (FIFO). Освобождается слот, producer разблокируется и помещает "C" в буфер.',
          en: 'main receives "A" (FIFO). A slot opens up, producer unblocks and pushes "C" into the buffer.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'running', action: '<-ch returned "A"' },
          { id: 'g-p', name: 'producer', status: 'done', action: 'Sent "C" -> Done' },
        ],
        channel: { name: 'ch (cap 2)', capacity: 2, buffer: ['"B"', '"C"'] },
        consoleOutput: ['A'],
      },
      {
        line: 11,
        statusLabel: { ru: 'Буфер опустошён', en: 'Buffer drained' },
        explanation: {
          ru: 'main считывает оставшиеся "B" и "C" в порядке FIFO. Канал пуст, программа завершена.',
          en: 'main reads the remaining "B" and "C" in FIFO order. Channel is empty and program completes.',
        },
        goroutines: [
          { id: 'g-main', name: 'main()', status: 'done', action: 'Read "B", "C" -> Done' },
          { id: 'g-p', name: 'producer', status: 'done', action: 'Done' },
        ],
        channel: { name: 'ch (cap 2)', capacity: 2, buffer: [] },
        consoleOutput: ['A', 'B', 'C'],
      },
    ],
  },
];

export const GO_MUTEX_EXAMPLES: ThreadExample[] = [
  {
    id: 'go-race-condition',
    title: { ru: 'Go Data Race (без sync.Mutex)', en: 'Go Data Race (no sync.Mutex)' },
    badge: 'go -race',
    description: {
      ru: 'Две горутины одновременно увеличивают общий counter без sync.Mutex. Из-за истинного параллелизма (GOMAXPROCS > 1) возникает Data Race и потеря обновления.',
      en: 'Two goroutines increment a shared counter concurrently without sync.Mutex. With true parallelism (GOMAXPROCS > 1), a Data Race causes a lost update.',
    },
    language: 'go',
    code: `counter := 0

go func() { counter++ }() // Goroutine 1
go func() { counter++ }() // Goroutine 2
// Run with: go run -race main.go`,
    steps: [
      {
        line: 1,
        statusLabel: { ru: 'Две горутины стартуют параллельно', en: 'Two goroutines start in parallel' },
        explanation: {
          ru: 'counter = 0. Горутины G1 и G2 запускаются на разных ядрах CPU без блокировок.',
          en: 'counter = 0. Goroutines G1 and G2 run on different CPU cores with no synchronization.',
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1', status: 'running', currentOp: 'READ counter (0)', localRegs: { reg: '0' }, holdingLocks: [] },
          { id: 'g2', name: 'Goroutine 2', status: 'running', currentOp: 'READ counter (0)', localRegs: { reg: '0' }, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '0', highlight: true }],
        consoleOutput: [],
      },
      {
        line: 4,
        statusLabel: { ru: 'DATA RACE: перезапись значения!', en: 'DATA RACE: Lost Update!' },
        explanation: {
          ru: 'Обе горутины прочитали 0, прибавили 1 и записали 1. Детектор go -race фиксирует Data Race!',
          en: 'Both goroutines read 0, added 1, and wrote 1. The go -race detector reports a Data Race!',
        },
        alert: {
          kind: 'race',
          text: {
            ru: 'WARNING: DATA RACE — обе горутины записали counter = 1 вместо 2',
            en: 'WARNING: DATA RACE — both goroutines wrote counter = 1 instead of 2',
          },
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1', status: 'done', currentOp: 'WRITE counter = 1', localRegs: { reg: '1' }, holdingLocks: [] },
          { id: 'g2', name: 'Goroutine 2', status: 'done', currentOp: 'WRITE counter = 1', localRegs: { reg: '1' }, holdingLocks: [] },
        ],
        mutexes: [],
        sharedResources: [{ name: 'counter', value: '1 (expected 2!)', corrupted: true }],
        consoleOutput: ['WARNING: DATA RACE at counter', 'Final counter = 1'],
      },
    ],
  },
  {
    id: 'go-sync-mutex',
    title: { ru: 'Go sync.Mutex + WaitGroup (SafeBank)', en: 'Go sync.Mutex + WaitGroup (SafeBank)' },
    badge: 'sync.Mutex',
    description: {
      ru: 'Идиоматичный Go-паттерн: структура со встроенным sync.Mutex, defer mu.Unlock() и sync.WaitGroup. Две горутины безопасно пополняют общий баланс.',
      en: 'Idiomatic Go pattern: a struct with sync.Mutex, defer mu.Unlock(), and sync.WaitGroup. Two goroutines safely deposit into a shared account balance.',
    },
    language: 'go',
    code: `type SafeBank struct {
  mu      sync.Mutex
  balance int
}

func (b *SafeBank) Deposit(amount int, wg *sync.WaitGroup) {
  defer wg.Done()
  b.mu.Lock()
  defer b.mu.Unlock()
  b.balance += amount
}

// main: G1 Deposit(+500), G2 Deposit(+300)
// wg.Wait() -> balance == 800`,
    steps: [
      {
        line: 8,
        statusLabel: { ru: 'G1 вызывает b.mu.Lock()', en: 'G1 calls b.mu.Lock()' },
        explanation: {
          ru: 'Обе горутины запущены (wg = 2). Goroutine 1 первой доходит до b.mu.Lock() и захватывает мьютекс.',
          en: 'Both goroutines start (wg = 2). Goroutine 1 reaches b.mu.Lock() first and acquires the mutex.',
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1 (+500)', status: 'running', currentOp: 'b.mu.Lock() -> OK', localRegs: { amount: '500' }, holdingLocks: ['b.mu'] },
          { id: 'g2', name: 'Goroutine 2 (+300)', status: 'waiting', currentOp: 'Entering Deposit(300)', localRegs: { amount: '300' }, holdingLocks: [] },
        ],
        mutexes: [{ id: 'mu', name: 'b.mu (sync.Mutex)', owner: 'Goroutine 1 (+500)', waitQueue: [] }],
        sharedResources: [
          { name: 'b.balance', value: '0' },
          { name: 'wg counter', value: '2' },
        ],
        consoleOutput: [],
      },
      {
        line: 8,
        statusLabel: { ru: 'G2 заблокирована на b.mu.Lock()', en: 'G2 blocks on b.mu.Lock()' },
        explanation: {
          ru: 'Goroutine 2 вызывает b.mu.Lock(), но мьютекс занят G1. Планировщик Go паркует G2 в очереди ожидания, не тратя CPU.',
          en: 'Goroutine 2 calls b.mu.Lock(), but G1 holds it. The Go runtime parks G2 in the mutex wait queue without burning CPU.',
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1 (+500)', status: 'running', currentOp: 'b.balance += 500', localRegs: { amount: '500' }, holdingLocks: ['b.mu'] },
          { id: 'g2', name: 'Goroutine 2 (+300)', status: 'blocked', currentOp: 'Parked on b.mu.Lock()', localRegs: { amount: '300' }, holdingLocks: [], waitingForLock: 'b.mu' },
        ],
        mutexes: [{ id: 'mu', name: 'b.mu (sync.Mutex)', owner: 'Goroutine 1 (+500)', waitQueue: ['Goroutine 2 (+300)'] }],
        sharedResources: [
          { name: 'b.balance', value: '500', highlight: true },
          { name: 'wg counter', value: '2' },
        ],
        consoleOutput: ['G1: balance = 500'],
      },
      {
        line: 9,
        statusLabel: { ru: 'G1: defer b.mu.Unlock() и wg.Done()', en: 'G1: defer b.mu.Unlock() & wg.Done()' },
        explanation: {
          ru: 'G1 выходит из Deposit: срабатывает defer b.mu.Unlock() и defer wg.Done() (wg → 1). Мьютекс передаётся G2.',
          en: 'G1 exits Deposit: defer b.mu.Unlock() and defer wg.Done() (wg → 1) run. The mutex wakes up and hands off to G2.',
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1 (+500)', status: 'done', currentOp: 'Unlock() & wg.Done()', localRegs: { amount: '500' }, holdingLocks: [] },
          { id: 'g2', name: 'Goroutine 2 (+300)', status: 'running', currentOp: 'b.mu.Lock() -> Acquired!', localRegs: { amount: '300' }, holdingLocks: ['b.mu'] },
        ],
        mutexes: [{ id: 'mu', name: 'b.mu (sync.Mutex)', owner: 'Goroutine 2 (+300)', waitQueue: [] }],
        sharedResources: [
          { name: 'b.balance', value: '500' },
          { name: 'wg counter', value: '1' },
        ],
        consoleOutput: ['G1: balance = 500'],
      },
      {
        line: 10,
        statusLabel: { ru: 'G2 обновляет баланс: 500 + 300 = 800', en: 'G2 updates balance: 500 + 300 = 800' },
        explanation: {
          ru: 'G2 безопасно читает актуальный баланс 500 и добавляет 300 → 800. Никаких гонок данных.',
          en: 'G2 safely reads the fresh balance 500 and adds 300 → 800. Zero data races.',
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1 (+500)', status: 'done', currentOp: 'Done', localRegs: { amount: '500' }, holdingLocks: [] },
          { id: 'g2', name: 'Goroutine 2 (+300)', status: 'running', currentOp: 'b.balance += 300', localRegs: { amount: '300' }, holdingLocks: ['b.mu'] },
        ],
        mutexes: [{ id: 'mu', name: 'b.mu (sync.Mutex)', owner: 'Goroutine 2 (+300)', waitQueue: [] }],
        sharedResources: [
          { name: 'b.balance', value: '800', highlight: true },
          { name: 'wg counter', value: '1' },
        ],
        consoleOutput: ['G1: balance = 500', 'G2: balance = 800'],
      },
      {
        line: 14,
        statusLabel: { ru: 'wg.Wait() завершён: balance == 800', en: 'wg.Wait() complete: balance == 800' },
        explanation: {
          ru: 'G2 освобождает b.mu и вызывает wg.Done() (wg → 0). main разблокируется после wg.Wait() с точным итогом 800.',
          en: 'G2 unlocks b.mu and calls wg.Done() (wg → 0). main unblocks from wg.Wait() with the exact final balance of 800.',
        },
        alert: {
          kind: 'safe',
          text: {
            ru: 'SAFE: sync.Mutex + WaitGroup гарантируют консистентный баланс = 800',
            en: 'SAFE: sync.Mutex + WaitGroup guarantee a consistent balance = 800',
          },
        },
        threads: [
          { id: 'g1', name: 'Goroutine 1 (+500)', status: 'done', currentOp: 'Done', localRegs: { amount: '500' }, holdingLocks: [] },
          { id: 'g2', name: 'Goroutine 2 (+300)', status: 'done', currentOp: 'Unlock() & wg.Done()', localRegs: { amount: '300' }, holdingLocks: [] },
        ],
        mutexes: [{ id: 'mu', name: 'b.mu (sync.Mutex)', owner: null, waitQueue: [] }],
        sharedResources: [
          { name: 'b.balance', value: '800' },
          { name: 'wg counter', value: '0' },
        ],
        consoleOutput: ['G1: balance = 500', 'G2: balance = 800', 'Final balance: 800'],
      },
    ],
  },
];
