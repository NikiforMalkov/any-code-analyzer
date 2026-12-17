import type { Locale } from '../i18n';
import type { ResolvedLanguage } from './types';

export type GcRuntime = 'js' | 'python';

export interface LocalizedText {
  ru: string;
  en: string;
}

export interface GcStackFrame {
  id: string;
  label: string;
  kind: 'global' | 'function' | 'popped';
  vars: {
    name: string;
    value: string;
    targetHeapId?: string;
    isNull?: boolean;
  }[];
}

export type HeapObjectStatus = 'active' | 'marked' | 'unreachable' | 'swept' | 'closure-env';

export interface GcHeapObject {
  id: string;
  label: string;
  kind: 'object' | 'array' | 'function' | 'closure-env' | 'node';
  fields: string;
  status: HeapObjectStatus;
  refCount?: number;
  pointsTo?: { label: string; targetHeapId: string }[];
}

export interface GcStep {
  line: number;
  phase: 'alloc' | 'mutate' | 'deref' | 'mark' | 'sweep' | 'cycle' | 'closure' | 'done';
  statusBadge: LocalizedText;
  explanation: LocalizedText;
  stackFrames: GcStackFrame[];
  heapObjects: GcHeapObject[];
  consoleOutput: string[];
}

export interface GcExample {
  id: string;
  runtime: GcRuntime;
  language: ResolvedLanguage;
  badge: string;
  title: LocalizedText;
  description: LocalizedText;
  code: string;
  steps: GcStep[];
}

export function pickGcText(text: LocalizedText, locale: Locale): string {
  return text[locale];
}

export const GC_MEMORY_EXAMPLES: GcExample[] = [
  {
    id: 'js-mark-sweep',
    runtime: 'js',
    language: 'javascript',
    badge: 'Mark-and-Sweep',
    title: {
      ru: 'V8 Mark-and-Sweep & Ссылки',
      en: 'V8 Mark-and-Sweep & References',
    },
    description: {
      ru: 'Показывает передачу объекта по ссылке (b = a), мутацию общего объекта в куче и освобождение недостижимой памяти алгоритмом Mark-and-Sweep.',
      en: 'Demonstrates shared heap references (b = a), mutation through an alias, and how V8 Mark-and-Sweep collects unreachable objects.',
    },
    code: `let a = { name: "Ada" };
let b = a;
b.name = "Grace";
console.log(a.name);
let c = [1, 2, 3];
a = null;
b = null;
// V8 GC: Mark & Sweep`,
    steps: [
      {
        line: 1,
        phase: 'alloc',
        statusBadge: { ru: 'Аллокация в куче', en: 'Heap Allocation' },
        explanation: {
          ru: 'Создаётся объект #1 { name: "Ada" } в куче (Heap). В стеке переменная a хранит ссылку (указатель) на #1.',
          en: 'Object #1 { name: "Ada" } is allocated on the Heap. Stack variable a stores a reference pointing to #1.',
        },
        stackFrames: [
          { id: 'global', label: 'Global (Roots)', kind: 'global', vars: [{ name: 'a', value: '→ #1', targetHeapId: '#1' }] },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Ada" }', status: 'active' },
        ],
        consoleOutput: [],
      },
      {
        line: 2,
        phase: 'alloc',
        statusBadge: { ru: 'Копирование ссылки', en: 'Reference Copy' },
        explanation: {
          ru: 'let b = a НЕ копирует объект! В стеке создаётся ещё одна ссылка b, указывающая на тот же объект #1 в куче.',
          en: 'let b = a does NOT clone the object! Stack variable b receives a copy of the reference pointing to the same #1 on the Heap.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Ada" }', status: 'active' },
        ],
        consoleOutput: [],
      },
      {
        line: 3,
        phase: 'mutate',
        statusBadge: { ru: 'Мутация по ссылке', en: 'Mutation via Reference' },
        explanation: {
          ru: 'b.name = "Grace" изменяет объект #1 в куче. Поскольку a и b ссылаются на один и тот же адрес, изменение видно через обе переменные.',
          en: 'b.name = "Grace" mutates #1 on the Heap. Because a and b share the same address, both variables observe the change.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Grace" }', status: 'active' },
        ],
        consoleOutput: [],
      },
      {
        line: 4,
        phase: 'mutate',
        statusBadge: { ru: 'Чтение через a', en: 'Read via a' },
        explanation: {
          ru: 'console.log(a.name) выводит "Grace", подтверждая, что a и b указывают на один объект #1.',
          en: 'console.log(a.name) prints "Grace", confirming a and b point to the exact same heap object #1.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Grace" }', status: 'active' },
        ],
        consoleOutput: ['Grace'],
      },
      {
        line: 5,
        phase: 'alloc',
        statusBadge: { ru: 'Новый массив в куче', en: 'New Heap Array' },
        explanation: {
          ru: 'В куче выделяется массив #2 [1, 2, 3], переменная c в стеке ссылается на него.',
          en: 'Array #2 [1, 2, 3] is allocated on the Heap and referenced by stack root c.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
              { name: 'c', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Grace" }', status: 'active' },
          { id: '#2', label: 'Array', kind: 'array', fields: '[1, 2, 3]', status: 'active' },
        ],
        consoleOutput: ['Grace'],
      },
      {
        line: 7,
        phase: 'deref',
        statusBadge: { ru: 'Обнуление ссылок', en: 'References Dropped' },
        explanation: {
          ru: 'a = null и b = null разрывают все связи с объектом #1. Он всё ещё в куче, но больше недостижим от корней (Roots).',
          en: 'a = null and b = null sever all links to #1. It still occupies heap memory, but is now unreachable from GC Roots.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: 'null', isNull: true },
              { name: 'b', value: 'null', isNull: true },
              { name: 'c', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Grace" }', status: 'unreachable' },
          { id: '#2', label: 'Array', kind: 'array', fields: '[1, 2, 3]', status: 'active' },
        ],
        consoleOutput: ['Grace'],
      },
      {
        line: 8,
        phase: 'mark',
        statusBadge: { ru: 'GC Фаза 1: Mark (Разметка)', en: 'GC Phase 1: Mark' },
        explanation: {
          ru: 'Сборщик мусора начинает обход от GC Roots (Global). Находит c → #2 и помечает #2 как достижимый (Marked). Объект #1 не помечен.',
          en: 'The Garbage Collector traverses from GC Roots (Global). It reaches c → #2 and marks #2 as alive. Object #1 remains unmarked.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: 'null', isNull: true },
              { name: 'b', value: 'null', isNull: true },
              { name: 'c', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object', kind: 'object', fields: '{ name: "Grace" }', status: 'unreachable' },
          { id: '#2', label: 'Array', kind: 'array', fields: '[1, 2, 3]', status: 'marked' },
        ],
        consoleOutput: ['Grace'],
      },
      {
        line: 8,
        phase: 'sweep',
        statusBadge: { ru: 'GC Фаза 2: Sweep (Очистка)', en: 'GC Phase 2: Sweep' },
        explanation: {
          ru: 'Непомеченный объект #1 удаляется из кучи, память освобождается. Помеченный массив #2 остаётся нетронутым.',
          en: 'Unmarked object #1 is swept and its memory is reclaimed. Marked array #2 survives the GC cycle.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Global (Roots)',
            kind: 'global',
            vars: [
              { name: 'a', value: 'null', isNull: true },
              { name: 'b', value: 'null', isNull: true },
              { name: 'c', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Object (Freed)', kind: 'object', fields: 'Memory reclaimed', status: 'swept' },
          { id: '#2', label: 'Array', kind: 'array', fields: '[1, 2, 3]', status: 'marked' },
        ],
        consoleOutput: ['Grace'],
      },
    ],
  },
  {
    id: 'js-closure',
    runtime: 'js',
    language: 'javascript',
    badge: 'Closure',
    title: {
      ru: 'Замыкание и Scope Chain',
      en: 'Closure & Scope Chain',
    },
    description: {
      ru: 'Показывает, как внутренняя функция inc() удерживает лексическое окружение внешней функции makeCounter() в куче даже после её завершения.',
      en: 'Shows how an inner function inc() retains the outer function makeCounter() lexical environment on the Heap even after makeCounter() returns.',
    },
    code: `function makeCounter() {
  let count = 0;
  return function inc() {
    count += 1;
    return count;
  };
}
const counter = makeCounter();
console.log(counter());
console.log(counter());`,
    steps: [
      {
        line: 8,
        phase: 'alloc',
        statusBadge: { ru: 'Вызов makeCounter()', en: 'Call makeCounter()' },
        explanation: {
          ru: 'Вызов makeCounter() создаёт фрейм на стеке и лексическое окружение Env #1 с переменной count = 0.',
          en: 'Calling makeCounter() pushes a stack frame and creates Lexical Environment Env #1 with count = 0.',
        },
        stackFrames: [
          { id: 'global', label: 'Global', kind: 'global', vars: [{ name: 'counter', value: '<uninit>' }] },
          { id: 'make', label: 'makeCounter()', kind: 'function', vars: [{ name: 'count', value: '0', targetHeapId: '#env1' }] },
        ],
        heapObjects: [
          { id: '#env1', label: 'LexicalEnv (makeCounter)', kind: 'closure-env', fields: '{ count: 0 }', status: 'closure-env' },
        ],
        consoleOutput: [],
      },
      {
        line: 3,
        phase: 'closure',
        statusBadge: { ru: 'Создание замыкания', en: 'Closure Created' },
        explanation: {
          ru: 'Создаётся функция inc (#fn1). Её скрытая ссылка [[Environment]] запоминает окружение #env1 { count: 0 }.',
          en: 'Function inc (#fn1) is allocated on the Heap. Its internal [[Environment]] link captures #env1 { count: 0 }.',
        },
        stackFrames: [
          { id: 'global', label: 'Global', kind: 'global', vars: [{ name: 'counter', value: '<uninit>' }] },
          { id: 'make', label: 'makeCounter()', kind: 'function', vars: [{ name: 'return', value: '→ #fn1', targetHeapId: '#fn1' }] },
        ],
        heapObjects: [
          {
            id: '#fn1',
            label: 'ƒ inc()',
            kind: 'function',
            fields: '[[Environment]] → #env1',
            status: 'active',
            pointsTo: [{ label: '[[Env]]', targetHeapId: '#env1' }],
          },
          { id: '#env1', label: 'LexicalEnv (makeCounter)', kind: 'closure-env', fields: '{ count: 0 }', status: 'closure-env' },
        ],
        consoleOutput: [],
      },
      {
        line: 8,
        phase: 'closure',
        statusBadge: { ru: 'Фрейм удалён, Env жив!', en: 'Frame Popped, Env Retained!' },
        explanation: {
          ru: 'makeCounter() завершилась и ушла со стека, но #env1 НЕ удалён GC: на него ссылается counter → #fn1.[[Environment]].',
          en: 'makeCounter() has popped off the Call Stack, yet #env1 is NOT garbage collected because counter → #fn1.[[Environment]] keeps it reachable.',
        },
        stackFrames: [
          { id: 'global', label: 'Global', kind: 'global', vars: [{ name: 'counter', value: '→ #fn1', targetHeapId: '#fn1' }] },
        ],
        heapObjects: [
          {
            id: '#fn1',
            label: 'ƒ inc()',
            kind: 'function',
            fields: '[[Environment]] → #env1',
            status: 'marked',
            pointsTo: [{ label: '[[Env]]', targetHeapId: '#env1' }],
          },
          { id: '#env1', label: 'Closure Env (Retained)', kind: 'closure-env', fields: '{ count: 0 }', status: 'closure-env' },
        ],
        consoleOutput: [],
      },
      {
        line: 9,
        phase: 'mutate',
        statusBadge: { ru: 'Первый вызов counter()', en: 'First counter() Call' },
        explanation: {
          ru: 'inc() ищет count по Scope Chain, находит его в #env1 и увеличивает до 1. В консоль выводится 1.',
          en: 'inc() resolves count via its Scope Chain in #env1 and increments it to 1. Logs 1.',
        },
        stackFrames: [
          { id: 'global', label: 'Global', kind: 'global', vars: [{ name: 'counter', value: '→ #fn1', targetHeapId: '#fn1' }] },
          { id: 'inc1', label: 'inc()', kind: 'function', vars: [{ name: 'outer', value: '→ #env1', targetHeapId: '#env1' }] },
        ],
        heapObjects: [
          {
            id: '#fn1',
            label: 'ƒ inc()',
            kind: 'function',
            fields: '[[Environment]] → #env1',
            status: 'active',
            pointsTo: [{ label: '[[Env]]', targetHeapId: '#env1' }],
          },
          { id: '#env1', label: 'Closure Env (Retained)', kind: 'closure-env', fields: '{ count: 1 }', status: 'closure-env' },
        ],
        consoleOutput: ['1'],
      },
      {
        line: 10,
        phase: 'done',
        statusBadge: { ru: 'Второй вызов counter()', en: 'Second counter() Call' },
        explanation: {
          ru: 'Состояние count сохранилось между вызовами в куче! Повторный вызов увеличивает count до 2.',
          en: 'State persisted on the Heap across calls! Calling counter() again increments count to 2.',
        },
        stackFrames: [
          { id: 'global', label: 'Global', kind: 'global', vars: [{ name: 'counter', value: '→ #fn1', targetHeapId: '#fn1' }] },
        ],
        heapObjects: [
          {
            id: '#fn1',
            label: 'ƒ inc()',
            kind: 'function',
            fields: '[[Environment]] → #env1',
            status: 'marked',
            pointsTo: [{ label: '[[Env]]', targetHeapId: '#env1' }],
          },
          { id: '#env1', label: 'Closure Env (Retained)', kind: 'closure-env', fields: '{ count: 2 }', status: 'closure-env' },
        ],
        consoleOutput: ['1', '2'],
      },
    ],
  },
  {
    id: 'py-refcount',
    runtime: 'python',
    language: 'python',
    badge: 'RefCount',
    title: {
      ru: 'CPython Reference Counting',
      en: 'CPython Reference Counting',
    },
    description: {
      ru: 'В CPython каждый объект хранит счётчик ссылок (ob_refcnt). Как только счётчик падает до 0, объект мгновенно удаляется без ожидания GC.',
      en: 'In CPython every PyObject tracks ob_refcnt. The moment refcount reaches 0, the object is immediately deallocated.',
    },
    code: `a = [10, 20]
b = a
b.append(30)
print(a)
del a
del b`,
    steps: [
      {
        line: 1,
        phase: 'alloc',
        statusBadge: { ru: 'PyObject создан (ref = 1)', en: 'PyObject Created (ref = 1)' },
        explanation: {
          ru: 'Список [10, 20] создан в куче как PyListObject #1. Имя a ссылается на него → ob_refcnt = 1.',
          en: 'List [10, 20] is allocated as PyListObject #1 on the Heap. Name a binds to it → ob_refcnt = 1.',
        },
        stackFrames: [
          { id: 'global', label: 'Module Frame', kind: 'global', vars: [{ name: 'a', value: '→ #1', targetHeapId: '#1' }] },
        ],
        heapObjects: [
          { id: '#1', label: 'PyListObject', kind: 'array', fields: '[10, 20]', status: 'active', refCount: 1 },
        ],
        consoleOutput: [],
      },
      {
        line: 2,
        phase: 'alloc',
        statusBadge: { ru: 'Новая ссылка (ref = 2)', en: 'Alias Created (ref = 2)' },
        explanation: {
          ru: 'b = a привязывает имя b к тому же объекту #1. Счётчик ссылок увеличивается: ob_refcnt = 2.',
          en: 'b = a binds b to the same PyListObject #1. Reference count increases to ob_refcnt = 2.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Module Frame',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'PyListObject', kind: 'array', fields: '[10, 20]', status: 'active', refCount: 2 },
        ],
        consoleOutput: [],
      },
      {
        line: 3,
        phase: 'mutate',
        statusBadge: { ru: 'Мутация общего списка', en: 'Shared List Mutation' },
        explanation: {
          ru: 'b.append(30) изменяет список #1 на месте. print(a) выведет [10, 20, 30].',
          en: 'b.append(30) mutates #1 in place. print(a) outputs [10, 20, 30].',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Module Frame',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #1', targetHeapId: '#1' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'PyListObject', kind: 'array', fields: '[10, 20, 30]', status: 'active', refCount: 2 },
        ],
        consoleOutput: ['[10, 20, 30]'],
      },
      {
        line: 5,
        phase: 'deref',
        statusBadge: { ru: 'del a (ref = 1)', en: 'del a (ref = 1)' },
        explanation: {
          ru: 'del a удаляет имя a из кадра стека. Счётчик ссылок #1 уменьшается до 1 — объект остаётся жив из-за b.',
          en: 'del a unbinds name a. Refcount of #1 drops to 1 — object stays alive because b still references it.',
        },
        stackFrames: [
          { id: 'global', label: 'Module Frame', kind: 'global', vars: [{ name: 'b', value: '→ #1', targetHeapId: '#1' }] },
        ],
        heapObjects: [
          { id: '#1', label: 'PyListObject', kind: 'array', fields: '[10, 20, 30]', status: 'active', refCount: 1 },
        ],
        consoleOutput: ['[10, 20, 30]'],
      },
      {
        line: 6,
        phase: 'sweep',
        statusBadge: { ru: 'del b → ref = 0 (Удалён!)', en: 'del b → ref = 0 (Freed!)' },
        explanation: {
          ru: 'del b обнуляет ob_refcnt до 0. CPython немедленно освобождает память #1 без запуска паузы GC.',
          en: 'del b drops ob_refcnt to 0. CPython immediately deallocates #1 without waiting for a GC pause.',
        },
        stackFrames: [
          { id: 'global', label: 'Module Frame', kind: 'global', vars: [] },
        ],
        heapObjects: [
          { id: '#1', label: 'PyListObject (Freed)', kind: 'array', fields: 'Deallocated immediately', status: 'swept', refCount: 0 },
        ],
        consoleOutput: ['[10, 20, 30]'],
      },
    ],
  },
  {
    id: 'py-cyclic-gc',
    runtime: 'python',
    language: 'python',
    badge: 'Cyclic GC',
    title: {
      ru: 'Циклические ссылки (Cyclic GC)',
      en: 'Reference Cycles (Cyclic GC)',
    },
    description: {
      ru: 'Демонстрирует главную проблему Reference Counting: два объекта ссылаются друг на друга, и после del их refcount остаётся 1. Их очищает только Cyclic GC.',
      en: 'Demonstrates the classic Reference Counting pitfall: two objects reference each other so refcount stays 1 after del. CPython Cyclic GC breaks the cycle.',
    },
    code: `a = Node("A")
b = Node("B")
a.next = b
b.next = a
del a
del b
# gc.collect() — Cyclic GC`,
    steps: [
      {
        line: 2,
        phase: 'alloc',
        statusBadge: { ru: 'Два узла в куче', en: 'Two Heap Nodes' },
        explanation: {
          ru: 'Созданы два объекта Node("A") (#1) и Node("B") (#2). У каждого ob_refcnt = 1 (от переменных a и b).',
          en: 'Node("A") (#1) and Node("B") (#2) are allocated. Each has ob_refcnt = 1 from variables a and b.',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Module Frame',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          { id: '#1', label: 'Node("A")', kind: 'node', fields: '{ next: None }', status: 'active', refCount: 1 },
          { id: '#2', label: 'Node("B")', kind: 'node', fields: '{ next: None }', status: 'active', refCount: 1 },
        ],
        consoleOutput: [],
      },
      {
        line: 4,
        phase: 'cycle',
        statusBadge: { ru: 'Образован цикл (#1 ↔ #2)', en: 'Reference Cycle (#1 ↔ #2)' },
        explanation: {
          ru: 'a.next = b и b.next = a замыкают цикл в куче. Теперь у каждого объекта ob_refcnt = 2 (из стека + от соседа).',
          en: 'a.next = b and b.next = a form a cycle on the Heap. Each node now has ob_refcnt = 2 (stack + neighbor).',
        },
        stackFrames: [
          {
            id: 'global',
            label: 'Module Frame',
            kind: 'global',
            vars: [
              { name: 'a', value: '→ #1', targetHeapId: '#1' },
              { name: 'b', value: '→ #2', targetHeapId: '#2' },
            ],
          },
        ],
        heapObjects: [
          {
            id: '#1',
            label: 'Node("A")',
            kind: 'node',
            fields: '{ next: → #2 }',
            status: 'active',
            refCount: 2,
            pointsTo: [{ label: 'next', targetHeapId: '#2' }],
          },
          {
            id: '#2',
            label: 'Node("B")',
            kind: 'node',
            fields: '{ next: → #1 }',
            status: 'active',
            refCount: 2,
            pointsTo: [{ label: 'next', targetHeapId: '#1' }],
          },
        ],
        consoleOutput: [],
      },
      {
        line: 6,
        phase: 'deref',
        statusBadge: { ru: 'Утечка для RefCount! (ref = 1)', en: 'RefCount Leak! (ref = 1)' },
        explanation: {
          ru: 'После del a и del b из стека нет ни одной ссылки, но #1 и #2 держат друг друга (ref = 1). Обычный подсчёт ссылок НЕ может их удалить!',
          en: 'After del a and del b, no stack roots point to #1 or #2, yet they keep each other at ref = 1. Pure reference counting cannot free them!',
        },
        stackFrames: [
          { id: 'global', label: 'Module Frame', kind: 'global', vars: [] },
        ],
        heapObjects: [
          {
            id: '#1',
            label: 'Node("A")',
            kind: 'node',
            fields: '{ next: → #2 }',
            status: 'unreachable',
            refCount: 1,
            pointsTo: [{ label: 'next', targetHeapId: '#2' }],
          },
          {
            id: '#2',
            label: 'Node("B")',
            kind: 'node',
            fields: '{ next: → #1 }',
            status: 'unreachable',
            refCount: 1,
            pointsTo: [{ label: 'next', targetHeapId: '#1' }],
          },
        ],
        consoleOutput: [],
      },
      {
        line: 7,
        phase: 'sweep',
        statusBadge: { ru: 'Cyclic GC разорвал цикл!', en: 'Cyclic GC Collected Cycle!' },
        explanation: {
          ru: 'Циклический сборщик мусора CPython (gc.collect) находит изолированный остров без внешних ссылок и освобождает оба объекта.',
          en: 'CPython Cyclic GC (gc.collect) detects the isolated island with zero external references and reclaims both nodes.',
        },
        stackFrames: [
          { id: 'global', label: 'Module Frame', kind: 'global', vars: [] },
        ],
        heapObjects: [
          { id: '#1', label: 'Node("A") (Freed)', kind: 'node', fields: 'Cycle broken & freed', status: 'swept', refCount: 0 },
          { id: '#2', label: 'Node("B") (Freed)', kind: 'node', fields: 'Cycle broken & freed', status: 'swept', refCount: 0 },
        ],
        consoleOutput: [],
      },
    ],
  },
];

export function getGcExamplesByRuntime(runtime: GcRuntime): GcExample[] {
  return GC_MEMORY_EXAMPLES.filter((e) => e.runtime === runtime);
}
