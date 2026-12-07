import type { Locale } from '../i18n';
import type { ResolvedLanguage } from './types';

export type EventLoopRuntime = 'js' | 'python';

export interface LocalizedText {
  ru: string;
  en: string;
}

export interface LoopItem {
  id: string;
  label: string;
  detail?: string;
  kind?: 'sync' | 'microtask' | 'macrotask' | 'webapi' | 'coroutine' | 'task' | 'selector' | 'callback';
}

export interface EventLoopStep {
  line: number;
  phase: 'sync' | 'webapi' | 'microtask' | 'macrotask' | 'loop-check' | 'coroutine' | 'await' | 'selector' | 'done';
  loopStatus: LocalizedText;
  explanation: LocalizedText;
  /** Call Stack (JS) or Running Frame / Coroutine (Python) */
  callStack: LoopItem[];
  /** Web APIs (JS) or I/O Selector & Timers (Python) */
  asyncHost: LoopItem[];
  /** Microtask Queue (JS) or Ready Queue (Python) */
  priorityQueue: LoopItem[];
  /** Macrotask Queue (JS) or Suspended / Pending Tasks (Python) */
  secondaryQueue: LoopItem[];
  /** Console output up to this step */
  consoleOutput: string[];
  /** Optional highlight of which flow arrow is active */
  activeTransfer?:
    | 'stack-to-host'
    | 'host-to-secondary'
    | 'stack-to-priority'
    | 'priority-to-stack'
    | 'secondary-to-stack'
    | 'host-to-priority'
    | 'stack-to-secondary';
}

export interface EventLoopExample {
  id: string;
  runtime: EventLoopRuntime;
  language: ResolvedLanguage;
  title: LocalizedText;
  badge: string;
  description: LocalizedText;
  code: string;
  steps: EventLoopStep[];
}

export const EVENT_LOOP_EXAMPLES: EventLoopExample[] = [
  // =========================================================================
  // JAVASCRIPT / TYPESCRIPT EXAMPLES
  // =========================================================================
  {
    id: 'js-micro-vs-macro',
    runtime: 'js',
    language: 'javascript',
    title: {
      ru: 'Promise vs setTimeout',
      en: 'Promise vs setTimeout',
    },
    badge: 'JS · Micro vs Macro',
    description: {
      ru: 'Классический пример приоритета: микрозадачи (Promise.then) всегда выполняются раньше макрозадач (setTimeout), как только Call Stack пустеет.',
      en: 'Classic priority demo: microtasks (Promise.then) always drain completely before the next macrotask (setTimeout) runs once the Call Stack is empty.',
    },
    code: `console.log('1: Start');

setTimeout(() => {
  console.log('2: setTimeout (Macrotask)');
}, 0);

Promise.resolve().then(() => {
  console.log('3: Promise.then (Microtask)');
});

console.log('4: End');`,
    steps: [
      {
        line: 1,
        phase: 'sync',
        loopStatus: { ru: 'Выполнение синхронного кода', en: 'Executing synchronous script' },
        explanation: {
          ru: 'Скрипт попадает в Call Stack. Выполняется console.log("1: Start").',
          en: 'The script enters the Call Stack. console.log("1: Start") runs immediately.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'log1', label: "console.log('1: Start')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: ['1: Start'],
      },
      {
        line: 3,
        phase: 'webapi',
        loopStatus: { ru: 'Регистрация таймера в Web APIs', en: 'Registering timer in Web APIs' },
        explanation: {
          ru: 'setTimeout(..., 0) передаёт колбэк в Web APIs (таймеры браузера/Node). Call Stack не блокируется.',
          en: 'setTimeout(..., 0) hands the callback off to Web APIs. The Call Stack does not block.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'st', label: 'setTimeout(cb, 0)', kind: 'macrotask' },
        ],
        asyncHost: [
          { id: 't1', label: 'Timer (0ms)', detail: '() => log("2: setTimeout")', kind: 'webapi' },
        ],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: ['1: Start'],
        activeTransfer: 'stack-to-host',
      },
      {
        line: 7,
        phase: 'microtask',
        loopStatus: { ru: 'Добавление в Microtask Queue', en: 'Enqueuing Microtask' },
        explanation: {
          ru: 'Таймер 0ms уже сработал и переместил колбэк в Macrotask Queue. Тем временем Promise.resolve().then() кладёт свой колбэк в Microtask Queue.',
          en: 'The 0ms timer expired and moved its callback to the Macrotask Queue. Meanwhile, Promise.resolve().then() schedules its handler in the Microtask Queue.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'pr', label: 'Promise.resolve().then(cb)', kind: 'microtask' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'm1', label: 'Promise.then cb', detail: 'log("3: Promise.then")', kind: 'microtask' },
        ],
        secondaryQueue: [
          { id: 'mac1', label: 'setTimeout cb', detail: 'log("2: setTimeout")', kind: 'macrotask' },
        ],
        consoleOutput: ['1: Start'],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 11,
        phase: 'sync',
        loopStatus: { ru: 'Выполнение синхронного кода', en: 'Executing synchronous script' },
        explanation: {
          ru: 'Выполняется последний синхронный вызов console.log("4: End"). Очереди пока ждут.',
          en: 'The final synchronous statement console.log("4: End") executes while both queues wait.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'log4', label: "console.log('4: End')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'm1', label: 'Promise.then cb', detail: 'log("3: Promise.then")', kind: 'microtask' },
        ],
        secondaryQueue: [
          { id: 'mac1', label: 'setTimeout cb', detail: 'log("2: setTimeout")', kind: 'macrotask' },
        ],
        consoleOutput: ['1: Start', '4: End'],
      },
      {
        line: 11,
        phase: 'loop-check',
        loopStatus: { ru: 'Event Loop: Call Stack пуст → проверка Microtasks', en: 'Event Loop: Call Stack empty → check Microtasks' },
        explanation: {
          ru: 'main() завершилась, Call Stack пуст. Event Loop сначала ОБЯЗАН полностью очистить Microtask Queue, прежде чем брать макрозадачи.',
          en: 'main() finished and Call Stack is empty. The Event Loop MUST drain the entire Microtask Queue before picking any macrotask.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [
          { id: 'm1', label: 'Promise.then cb', detail: 'log("3: Promise.then")', kind: 'microtask' },
        ],
        secondaryQueue: [
          { id: 'mac1', label: 'setTimeout cb', detail: 'log("2: setTimeout")', kind: 'macrotask' },
        ],
        consoleOutput: ['1: Start', '4: End'],
        activeTransfer: 'priority-to-stack',
      },
      {
        line: 8,
        phase: 'microtask',
        loopStatus: { ru: 'Выполнение микрозадачи', en: 'Running Microtask' },
        explanation: {
          ru: 'Колбэк Promise.then перемещён в Call Stack и выводит "3: Promise.then (Microtask)".',
          en: 'The Promise.then callback is pushed onto the Call Stack and logs "3: Promise.then (Microtask)".',
        },
        callStack: [
          { id: 'm1-run', label: 'Promise.then cb', kind: 'microtask' },
          { id: 'log3', label: "console.log('3: Promise.then')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [
          { id: 'mac1', label: 'setTimeout cb', detail: 'log("2: setTimeout")', kind: 'macrotask' },
        ],
        consoleOutput: ['1: Start', '4: End', '3: Promise.then (Microtask)'],
      },
      {
        line: 4,
        phase: 'macrotask',
        loopStatus: { ru: 'Event Loop: Microtasks пусты → берём Macrotask', en: 'Event Loop: Microtasks empty → pick Macrotask' },
        explanation: {
          ru: 'Microtask Queue пуста! Event Loop берёт следующую задачу из Macrotask Queue (setTimeout) и запускает её в Call Stack.',
          en: 'Microtask Queue is empty! The Event Loop dequeues the next Macrotask (setTimeout) and runs it on the Call Stack.',
        },
        callStack: [
          { id: 'mac1-run', label: 'setTimeout cb', kind: 'macrotask' },
          { id: 'log2', label: "console.log('2: setTimeout')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          '1: Start',
          '4: End',
          '3: Promise.then (Microtask)',
          '2: setTimeout (Macrotask)',
        ],
        activeTransfer: 'secondary-to-stack',
      },
      {
        line: 11,
        phase: 'done',
        loopStatus: { ru: 'Очереди пусты — выполнение завершено', en: 'All queues empty — idle' },
        explanation: {
          ru: 'Итоговый порядок вывода: 1 → 4 → 3 → 2. Синхронный код → все Microtasks → Macrotask.',
          en: 'Final output order: 1 → 4 → 3 → 2. Synchronous code → all Microtasks → Macrotask.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          '1: Start',
          '4: End',
          '3: Promise.then (Microtask)',
          '2: setTimeout (Macrotask)',
        ],
      },
    ],
  },
  {
    id: 'ts-async-await',
    runtime: 'js',
    language: 'typescript',
    title: {
      ru: 'TypeScript async/await',
      en: 'TypeScript async/await',
    },
    badge: 'TS · async/await',
    description: {
      ru: 'Показывает, как await приостанавливает async-функцию и планирует продолжение как микрозадачу, возвращая управление вызывающему коду.',
      en: 'Shows how await suspends an async function and schedules its continuation as a microtask, yielding control back to the caller.',
    },
    code: `async function fetchUser(): Promise<void> {
  console.log('A: before await');
  await Promise.resolve('user_42');
  console.log('B: after await (Microtask)');
}

console.log('1: sync start');
fetchUser();
queueMicrotask(() => console.log('2: queueMicrotask'));
console.log('3: sync end');`,
    steps: [
      {
        line: 7,
        phase: 'sync',
        loopStatus: { ru: 'Синхронный старт', en: 'Synchronous start' },
        explanation: {
          ru: 'Выполняется синхронный console.log("1: sync start").',
          en: 'Synchronous console.log("1: sync start") executes first.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'l1', label: "console.log('1: sync start')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: ['1: sync start'],
      },
      {
        line: 2,
        phase: 'sync',
        loopStatus: { ru: 'Тело async-функции до await выполняется синхронно', en: 'Async body before await runs synchronously' },
        explanation: {
          ru: 'Вызывается fetchUser(). Всё до первого await выполняется синхронно: выводится "A: before await".',
          en: 'fetchUser() is called. Everything up to the first await executes synchronously: logs "A: before await".',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'fu', label: 'fetchUser()', kind: 'sync' },
          { id: 'la', label: "console.log('A: before await')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: ['1: sync start', 'A: before await'],
      },
      {
        line: 3,
        phase: 'microtask',
        loopStatus: { ru: 'await приостанавливает fetchUser()', en: 'await suspends fetchUser()' },
        explanation: {
          ru: 'await встречает resolved Promise, приостанавливает fetchUser() и кладёт её продолжение (строка 4) в Microtask Queue. Управление возвращается в main().',
          en: 'await encounters a resolved Promise, suspends fetchUser(), and schedules its continuation (line 4) in the Microtask Queue. Control returns to main().',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'fu', label: 'fetchUser() [suspending]', kind: 'microtask' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'cont', label: 'resume fetchUser()', detail: 'line 4: log("B: after await")', kind: 'microtask' },
        ],
        secondaryQueue: [],
        consoleOutput: ['1: sync start', 'A: before await'],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 9,
        phase: 'microtask',
        loopStatus: { ru: 'queueMicrotask добавляет задачу', en: 'queueMicrotask enqueues callback' },
        explanation: {
          ru: 'main() продолжает работу и вызывает queueMicrotask — колбэк встаёт в Microtask Queue за продолжением fetchUser().',
          en: 'main() resumes and calls queueMicrotask — its callback is queued behind the fetchUser() continuation.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'qm', label: 'queueMicrotask(cb)', kind: 'microtask' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'cont', label: 'resume fetchUser()', detail: 'line 4: log("B: after await")', kind: 'microtask' },
          { id: 'qm-cb', label: 'queueMicrotask cb', detail: 'log("2: queueMicrotask")', kind: 'microtask' },
        ],
        secondaryQueue: [],
        consoleOutput: ['1: sync start', 'A: before await'],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 10,
        phase: 'sync',
        loopStatus: { ru: 'Завершение синхронного кода', en: 'Finishing synchronous code' },
        explanation: {
          ru: 'Выполняется console.log("3: sync end"). Теперь Call Stack полностью освободится.',
          en: 'console.log("3: sync end") runs. The Call Stack is about to become empty.',
        },
        callStack: [
          { id: 'main', label: 'main()', kind: 'sync' },
          { id: 'l3', label: "console.log('3: sync end')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'cont', label: 'resume fetchUser()', detail: 'line 4: log("B: after await")', kind: 'microtask' },
          { id: 'qm-cb', label: 'queueMicrotask cb', detail: 'log("2: queueMicrotask")', kind: 'microtask' },
        ],
        secondaryQueue: [],
        consoleOutput: ['1: sync start', 'A: before await', '3: sync end'],
      },
      {
        line: 4,
        phase: 'microtask',
        loopStatus: { ru: 'Возобновление fetchUser() из Microtask Queue', en: 'Resuming fetchUser() from Microtask Queue' },
        explanation: {
          ru: 'Call Stack пуст. Event Loop берёт первую микрозадачу — продолжение fetchUser() — и выводит "B: after await (Microtask)".',
          en: 'Call Stack is empty. Event Loop pops the first microtask — fetchUser() continuation — and logs "B: after await (Microtask)".',
        },
        callStack: [
          { id: 'cont-run', label: 'fetchUser() [resumed]', kind: 'microtask' },
          { id: 'lb', label: "console.log('B: after await')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'qm-cb', label: 'queueMicrotask cb', detail: 'log("2: queueMicrotask")', kind: 'microtask' },
        ],
        secondaryQueue: [],
        consoleOutput: ['1: sync start', 'A: before await', '3: sync end', 'B: after await (Microtask)'],
        activeTransfer: 'priority-to-stack',
      },
      {
        line: 9,
        phase: 'microtask',
        loopStatus: { ru: 'Выполнение второй микрозадачи', en: 'Running second microtask' },
        explanation: {
          ru: 'Event Loop продолжает очищать Microtask Queue: выполняется колбэк из queueMicrotask.',
          en: 'Event Loop continues draining the Microtask Queue: executes the queueMicrotask callback.',
        },
        callStack: [
          { id: 'qm-run', label: 'queueMicrotask cb', kind: 'microtask' },
          { id: 'l2', label: "console.log('2: queueMicrotask')", kind: 'sync' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          '1: sync start',
          'A: before await',
          '3: sync end',
          'B: after await (Microtask)',
          '2: queueMicrotask',
        ],
        activeTransfer: 'priority-to-stack',
      },
      {
        line: 10,
        phase: 'done',
        loopStatus: { ru: 'Готово — все микрозадачи выполнены', en: 'Done — all microtasks completed' },
        explanation: {
          ru: 'Вывод: 1 → A → 3 → B → 2. async-функция выполняется синхронно до первого await, а код после await попадает в Microtask Queue.',
          en: 'Output: 1 → A → 3 → B → 2. An async function runs synchronously until its first await; the remainder is scheduled as a microtask.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          '1: sync start',
          'A: before await',
          '3: sync end',
          'B: after await (Microtask)',
          '2: queueMicrotask',
        ],
      },
    ],
  },

  // =========================================================================
  // PYTHON ASYNCIO EXAMPLES
  // =========================================================================
  {
    id: 'py-create-task',
    runtime: 'python',
    language: 'python',
    title: {
      ru: 'asyncio.create_task & sleep',
      en: 'asyncio.create_task & sleep',
    },
    badge: 'Python · Coroutines',
    description: {
      ru: 'Кооперативная многозадачность в Python: корутины добровольно отдают управление Event Loop через await, позволяя другим задачам выполняться во время ожидания I/O или таймеров.',
      en: 'Cooperative multitasking in Python: coroutines voluntarily yield control back to the Event Loop via await, letting other tasks run while timers or I/O wait.',
    },
    code: `import asyncio

async def worker(name: str, delay: float):
    print(f"{name}: start")
    await asyncio.sleep(delay)
    print(f"{name}: done")

async def main():
    t1 = asyncio.create_task(worker("Task-A", 0.2))
    t2 = asyncio.create_task(worker("Task-B", 0.1))
    print("main: tasks scheduled")
    await t1
    await t2

asyncio.run(main())`,
    steps: [
      {
        line: 15,
        phase: 'coroutine',
        loopStatus: { ru: 'asyncio.run() создаёт Event Loop и запускает main()', en: 'asyncio.run() creates Event Loop & starts main()' },
        explanation: {
          ru: 'asyncio.run(main()) создаёт цикл событий (Event Loop), оборачивает корутину main() в Task и ставит её на выполнение.',
          en: 'asyncio.run(main()) creates an Event Loop, wraps main() in a Task, and schedules it to run.',
        },
        callStack: [
          { id: 'main', label: 'Task(main)', detail: 'running coroutine', kind: 'coroutine' },
        ],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [],
      },
      {
        line: 9,
        phase: 'coroutine',
        loopStatus: { ru: 'create_task планирует Task-A в Ready Queue', en: 'create_task schedules Task-A in Ready Queue' },
        explanation: {
          ru: 'asyncio.create_task(worker("Task-A")) НЕ запускает воркер мгновенно — она кладёт Task-A._step() в Ready Queue (loop._ready).',
          en: 'asyncio.create_task(worker("Task-A")) does NOT run it immediately — it places Task-A._step() into the Ready Queue (loop._ready).',
        },
        callStack: [
          { id: 'main', label: 'Task(main)', detail: 'line 9: create_task', kind: 'coroutine' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'ta', label: 'Task-A._step()', detail: 'worker("Task-A", 0.2)', kind: 'task' },
        ],
        secondaryQueue: [],
        consoleOutput: [],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 10,
        phase: 'coroutine',
        loopStatus: { ru: 'create_task планирует Task-B в Ready Queue', en: 'create_task schedules Task-B in Ready Queue' },
        explanation: {
          ru: 'Task-B также добавлена в Ready Queue. Затем main() печатает "main: tasks scheduled" — обе задачи всё ещё ждут передачи управления.',
          en: 'Task-B is also added to the Ready Queue. main() then prints "main: tasks scheduled" — neither worker has started yet.',
        },
        callStack: [
          { id: 'main', label: 'Task(main)', detail: 'line 11: print(...)', kind: 'coroutine' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'ta', label: 'Task-A._step()', detail: 'worker("Task-A", 0.2)', kind: 'task' },
          { id: 'tb', label: 'Task-B._step()', detail: 'worker("Task-B", 0.1)', kind: 'task' },
        ],
        secondaryQueue: [],
        consoleOutput: ['main: tasks scheduled'],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 12,
        phase: 'await',
        loopStatus: { ru: 'await t1 приостанавливает main()', en: 'await t1 suspends main()' },
        explanation: {
          ru: 'main() доходит до await t1. Поскольку Task-A ещё не завершена, main() приостанавливается (Suspended) и отдаёт управление Event Loop.',
          en: 'main() hits await t1. Since Task-A is not done yet, main() suspends and yields control back to the Event Loop.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [
          { id: 'ta', label: 'Task-A._step()', detail: 'worker("Task-A", 0.2)', kind: 'task' },
          { id: 'tb', label: 'Task-B._step()', detail: 'worker("Task-B", 0.1)', kind: 'task' },
        ],
        secondaryQueue: [
          { id: 'main-wait', label: 'Task(main) [suspended]', detail: 'waiting for Task-A', kind: 'coroutine' },
        ],
        consoleOutput: ['main: tasks scheduled'],
        activeTransfer: 'stack-to-secondary',
      },
      {
        line: 5,
        phase: 'await',
        loopStatus: { ru: 'Task-A запускается и засыпает на 0.2s', en: 'Task-A runs and sleeps for 0.2s' },
        explanation: {
          ru: 'Event Loop берёт Task-A из Ready Queue. Она печатает "Task-A: start", регистрирует таймер 0.2s в Scheduled/Selector (loop._scheduled) и засыпает.',
          en: 'Event Loop pops Task-A from Ready Queue. It prints "Task-A: start", registers a 0.2s timer in Scheduled/Selector (loop._scheduled), and suspends.',
        },
        callStack: [
          { id: 'ta-run', label: 'Task-A (worker)', detail: 'await asyncio.sleep(0.2)', kind: 'coroutine' },
        ],
        asyncHost: [
          { id: 'timer-a', label: 'TimerHandle (0.2s)', detail: 'wake Task-A', kind: 'selector' },
        ],
        priorityQueue: [
          { id: 'tb', label: 'Task-B._step()', detail: 'worker("Task-B", 0.1)', kind: 'task' },
        ],
        secondaryQueue: [
          { id: 'main-wait', label: 'Task(main) [suspended]', detail: 'waiting for Task-A', kind: 'coroutine' },
          { id: 'ta-wait', label: 'Task-A [suspended]', detail: 'sleeping 0.2s', kind: 'coroutine' },
        ],
        consoleOutput: ['main: tasks scheduled', 'Task-A: start'],
        activeTransfer: 'stack-to-host',
      },
      {
        line: 5,
        phase: 'await',
        loopStatus: { ru: 'Task-B запускается и засыпает на 0.1s', en: 'Task-B runs and sleeps for 0.1s' },
        explanation: {
          ru: 'Теперь Event Loop запускает Task-B. Она печатает "Task-B: start", регистрирует более короткий таймер 0.1s и отдаёт управление.',
          en: 'Next, Event Loop runs Task-B. It prints "Task-B: start", registers a shorter 0.1s timer, and yields control.',
        },
        callStack: [
          { id: 'tb-run', label: 'Task-B (worker)', detail: 'await asyncio.sleep(0.1)', kind: 'coroutine' },
        ],
        asyncHost: [
          { id: 'timer-b', label: 'TimerHandle (0.1s)', detail: 'wake Task-B (fires first!)', kind: 'selector' },
          { id: 'timer-a', label: 'TimerHandle (0.2s)', detail: 'wake Task-A', kind: 'selector' },
        ],
        priorityQueue: [],
        secondaryQueue: [
          { id: 'main-wait', label: 'Task(main) [suspended]', detail: 'waiting for Task-A', kind: 'coroutine' },
          { id: 'ta-wait', label: 'Task-A [suspended]', detail: 'sleeping 0.2s', kind: 'coroutine' },
          { id: 'tb-wait', label: 'Task-B [suspended]', detail: 'sleeping 0.1s', kind: 'coroutine' },
        ],
        consoleOutput: ['main: tasks scheduled', 'Task-A: start', 'Task-B: start'],
        activeTransfer: 'stack-to-host',
      },
      {
        line: 6,
        phase: 'selector',
        loopStatus: { ru: 'Таймер 0.1s сработал → Task-B завершается', en: '0.1s timer fires → Task-B completes' },
        explanation: {
          ru: 'Selector/таймер 0.1s срабатывает первым и переносит Task-B в Ready Queue. Task-B возобновляется и печатает "Task-B: done".',
          en: 'The 0.1s timer fires first and moves Task-B to Ready Queue. Task-B resumes and prints "Task-B: done".',
        },
        callStack: [
          { id: 'tb-done', label: 'Task-B (worker)', detail: 'print("Task-B: done")', kind: 'coroutine' },
        ],
        asyncHost: [
          { id: 'timer-a', label: 'TimerHandle (0.2s)', detail: 'wake Task-A', kind: 'selector' },
        ],
        priorityQueue: [],
        secondaryQueue: [
          { id: 'main-wait', label: 'Task(main) [suspended]', detail: 'waiting for Task-A', kind: 'coroutine' },
          { id: 'ta-wait', label: 'Task-A [suspended]', detail: 'sleeping 0.2s', kind: 'coroutine' },
        ],
        consoleOutput: ['main: tasks scheduled', 'Task-A: start', 'Task-B: start', 'Task-B: done'],
        activeTransfer: 'host-to-priority',
      },
      {
        line: 6,
        phase: 'selector',
        loopStatus: { ru: 'Таймер 0.2s сработал → Task-A завершается и будит main()', en: '0.2s timer fires → Task-A finishes & wakes main()' },
        explanation: {
          ru: 'Срабатывает таймер 0.2s. Task-A печатает "Task-A: done" и завершается, добавляя ожидающую Task(main) обратно в Ready Queue.',
          en: 'The 0.2s timer fires. Task-A prints "Task-A: done" and completes, scheduling the awaiting Task(main) back into Ready Queue.',
        },
        callStack: [
          { id: 'ta-done', label: 'Task-A (worker)', detail: 'print("Task-A: done")', kind: 'coroutine' },
        ],
        asyncHost: [],
        priorityQueue: [
          { id: 'main-wake', label: 'Task(main)._wakeup()', detail: 'resume after await t1', kind: 'task' },
        ],
        secondaryQueue: [],
        consoleOutput: [
          'main: tasks scheduled',
          'Task-A: start',
          'Task-B: start',
          'Task-B: done',
          'Task-A: done',
        ],
        activeTransfer: 'priority-to-stack',
      },
      {
        line: 13,
        phase: 'done',
        loopStatus: { ru: 'main() завершена → Event Loop закрыт', en: 'main() finished → Event Loop closed' },
        explanation: {
          ru: 'main() возобновляется, видит что t2 уже готова (await t2 не блокирует), и завершается. asyncio.run() закрывает Event Loop.',
          en: 'main() resumes, sees t2 is already finished (await t2 returns immediately), and exits. asyncio.run() closes the Event Loop.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          'main: tasks scheduled',
          'Task-A: start',
          'Task-B: start',
          'Task-B: done',
          'Task-A: done',
        ],
      },
    ],
  },
  {
    id: 'py-call-soon-vs-later',
    runtime: 'python',
    language: 'python',
    title: {
      ru: 'call_soon vs call_later',
      en: 'call_soon vs call_later',
    },
    badge: 'Python · Loop Internals',
    description: {
      ru: 'Внутреннее устройство цикла Python asyncio: Ready Queue (call_soon / FIFO deque) vs Scheduled Heap (call_later / min-heap по времени).',
      en: 'Under the hood of Python asyncio: Ready Queue (call_soon / FIFO deque) vs Scheduled Heap (call_later / time-ordered min-heap).',
    },
    code: `import asyncio

async def main():
    loop = asyncio.get_running_loop()
    loop.call_later(0.05, print, "3: call_later (0.05s)")
    loop.call_soon(print, "2: call_soon (Ready Queue)")
    print("1: sync inside main")
    await asyncio.sleep(0.1)
    print("4: main finished")

asyncio.run(main())`,
    steps: [
      {
        line: 5,
        phase: 'selector',
        loopStatus: { ru: 'loop.call_later кладёт TimerHandle в min-heap', en: 'loop.call_later pushes TimerHandle to min-heap' },
        explanation: {
          ru: 'call_later(0.05, ...) добавляет TimerHandle в кучу запланированных таймеров (loop._scheduled).',
          en: 'call_later(0.05, ...) inserts a TimerHandle into the scheduled timer min-heap (loop._scheduled).',
        },
        callStack: [
          { id: 'main', label: 'Task(main)', detail: 'line 5: loop.call_later', kind: 'coroutine' },
        ],
        asyncHost: [
          { id: 'cl', label: 'TimerHandle (0.05s)', detail: 'print("3: call_later")', kind: 'selector' },
        ],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [],
        activeTransfer: 'stack-to-host',
      },
      {
        line: 6,
        phase: 'coroutine',
        loopStatus: { ru: 'loop.call_soon кладёт Handle в Ready Queue', en: 'loop.call_soon appends Handle to Ready Queue' },
        explanation: {
          ru: 'call_soon(...) добавляет Handle в FIFO-очередь loop._ready. Он выполнится на следующей итерации цикла, как только main() отдаст управление.',
          en: 'call_soon(...) appends a Handle to the FIFO loop._ready deque. It will run on the next loop iteration once main() yields.',
        },
        callStack: [
          { id: 'main', label: 'Task(main)', detail: 'line 6: loop.call_soon', kind: 'coroutine' },
        ],
        asyncHost: [
          { id: 'cl', label: 'TimerHandle (0.05s)', detail: 'print("3: call_later")', kind: 'selector' },
        ],
        priorityQueue: [
          { id: 'cs', label: 'Handle: print("2: call_soon")', detail: 'loop._ready FIFO', kind: 'callback' },
        ],
        secondaryQueue: [],
        consoleOutput: [],
        activeTransfer: 'stack-to-priority',
      },
      {
        line: 8,
        phase: 'await',
        loopStatus: { ru: 'print("1: sync") и await asyncio.sleep(0.1)', en: 'print("1: sync") and await asyncio.sleep(0.1)' },
        explanation: {
          ru: 'main() печатает "1: sync inside main", затем на await asyncio.sleep(0.1) ставит таймер 0.1s и отдаёт управление Event Loop.',
          en: 'main() prints "1: sync inside main", then awaits asyncio.sleep(0.1), registering a 0.1s timer and yielding to the Event Loop.',
        },
        callStack: [],
        asyncHost: [
          { id: 'cl', label: 'TimerHandle (0.05s)', detail: 'print("3: call_later")', kind: 'selector' },
          { id: 'sl', label: 'TimerHandle (0.10s)', detail: 'wake Task(main)', kind: 'selector' },
        ],
        priorityQueue: [
          { id: 'cs', label: 'Handle: print("2: call_soon")', detail: 'loop._ready FIFO', kind: 'callback' },
        ],
        secondaryQueue: [
          { id: 'main-s', label: 'Task(main) [suspended]', detail: 'sleeping 0.1s', kind: 'coroutine' },
        ],
        consoleOutput: ['1: sync inside main'],
        activeTransfer: 'stack-to-host',
      },
      {
        line: 6,
        phase: 'coroutine',
        loopStatus: { ru: 'Итерация цикла: выполнение Ready Queue', en: 'Loop tick: draining Ready Queue' },
        explanation: {
          ru: 'Event Loop выполняет готовые колбэки из Ready Queue: запускается Handle от call_soon → "2: call_soon (Ready Queue)".',
          en: 'Event Loop executes ready callbacks from Ready Queue: the call_soon Handle runs → "2: call_soon (Ready Queue)".',
        },
        callStack: [
          { id: 'cs-run', label: 'Handle: call_soon', detail: 'print("2: call_soon")', kind: 'callback' },
        ],
        asyncHost: [
          { id: 'cl', label: 'TimerHandle (0.05s)', detail: 'print("3: call_later")', kind: 'selector' },
          { id: 'sl', label: 'TimerHandle (0.10s)', detail: 'wake Task(main)', kind: 'selector' },
        ],
        priorityQueue: [],
        secondaryQueue: [
          { id: 'main-s', label: 'Task(main) [suspended]', detail: 'sleeping 0.1s', kind: 'coroutine' },
        ],
        consoleOutput: ['1: sync inside main', '2: call_soon (Ready Queue)'],
        activeTransfer: 'priority-to-stack',
      },
      {
        line: 5,
        phase: 'selector',
        loopStatus: { ru: '0.05s прошло → срабатывает call_later', en: '0.05s elapsed → call_later fires' },
        explanation: {
          ru: 'Через 0.05s Event Loop переносит готовый TimerHandle из _scheduled в _ready и выполняет его: "3: call_later (0.05s)".',
          en: 'After 0.05s, Event Loop moves the due TimerHandle from _scheduled to _ready and runs it: "3: call_later (0.05s)".',
        },
        callStack: [
          { id: 'cl-run', label: 'TimerHandle: call_later', detail: 'print("3: call_later")', kind: 'selector' },
        ],
        asyncHost: [
          { id: 'sl', label: 'TimerHandle (0.10s)', detail: 'wake Task(main)', kind: 'selector' },
        ],
        priorityQueue: [],
        secondaryQueue: [
          { id: 'main-s', label: 'Task(main) [suspended]', detail: 'sleeping 0.1s', kind: 'coroutine' },
        ],
        consoleOutput: [
          '1: sync inside main',
          '2: call_soon (Ready Queue)',
          '3: call_later (0.05s)',
        ],
        activeTransfer: 'host-to-priority',
      },
      {
        line: 9,
        phase: 'done',
        loopStatus: { ru: '0.10s прошло → main() завершается', en: '0.10s elapsed → main() finishes' },
        explanation: {
          ru: 'Срабатывает таймер 0.10s, main() возобновляется, печатает "4: main finished" и цикл событий завершается.',
          en: 'The 0.10s timer fires, main() resumes, prints "4: main finished", and the Event Loop shuts down.',
        },
        callStack: [],
        asyncHost: [],
        priorityQueue: [],
        secondaryQueue: [],
        consoleOutput: [
          '1: sync inside main',
          '2: call_soon (Ready Queue)',
          '3: call_later (0.05s)',
          '4: main finished',
        ],
      },
    ],
  },
];

export function getEventLoopExamplesByRuntime(runtime: EventLoopRuntime): EventLoopExample[] {
  return EVENT_LOOP_EXAMPLES.filter((ex) => ex.runtime === runtime);
}

export function pickLocalized(text: LocalizedText, locale: Locale): string {
  return text[locale];
}
