# Any Code Analyzer

[English](./README.md) | **Русский**

Интерактивное веб-приложение для визуализации выполнения кода в виде графа потока управления, пошаговой отладки с инспектором переменных и памяти, а также оценки временной и пространственной сложности алгоритмов.

## Скриншоты

### Анализатор кода и граф выполнения
![Анализатор кода и граф выполнения](./docs/screenshots/analyzer.png)

### Визуализация Event Loop и конкурентности
![Визуализация Event Loop и конкурентности](./docs/screenshots/event-loop.png)

### Визуализация памяти и GC
![Визуализация памяти и GC](./docs/screenshots/gc-memory.png)

## Возможности

- **Интерактивный граф выполнения**: Строит наглядный граф инструкций, ветвлений, циклов и вызовов функций на базе React Flow (`@xyflow/react`) и Dagre (`@dagrejs/dagre`). Клик по узлу позволяет перейти к соответствующему шагу выполнения.
- **Пошаговое воспроизведение**: Запуск, пауза, переходы вперёд/назад, сброс и настройка скорости с синхронной подсветкой активной строки в редакторе и текущего узла на графе.
- **Инспектор переменных и памяти**: Отображение значений переменных, состояния памяти и вывода программы на каждом шаге.
- **Анализ сложности алгоритмов**: Оценка временной и пространственной сложности (Big-O) с подсветкой «горячих точек» (hotspots) прямо в редакторе кода.
- **Поддержка нескольких языков и автоопределение**:
  - **JavaScript / TypeScript**: Полноценный AST-разбор и выполнение через `acorn`.
  - **Python, C++, Rust, Go, Java**: Универсальный структурный анализатор и модель пошагового выполнения.
- **Встроенные примеры**: Быстрый запуск готовых алгоритмов (сортировка пузырьком, бинарный поиск, рекурсивный Фибоначчи и др.).
- **Визуализация Event Loop и конкурентности (с группировкой по языкам)**: Отдельный режим **Event Loop** в шапке приложения, разделённый по языкам с подсветкой особенностей модели каждого языка:
  - **JavaScript / TypeScript**:
    - *Event Loop*: Отображение **Call Stack**, **Web APIs / Таймеров**, **Microtask Queue** и **Macrotask Queue** (`Promise vs setTimeout`, `TypeScript async/await`).
    - *Комбинаторы промисов*: Визуальная временная шкала для `Promise.all` (fail-fast), `Promise.race` (таймаут), `Promise.any` (первый успех) и `Promise.allSettled`.
  - **Python**:
    - *`asyncio` Event Loop*: Кооперативная многозадачность — **текущая корутина**, **I/O Selector и таймеры (`_scheduled`)**, **Ready Queue (`loop._ready`)** и **приостановленные задачи (`await`)**.
    - *Потоки, Race Condition и Deadlock*: Пошаговая визуализация двух потоков, общего ресурса и мьютексов (`Race Condition / Lost Update`, защита через `Mutex` и `AB-BA Deadlock`).
  - **Go**:
    - *Goroutines & Channels*: Состояния горутин (`RUNNING`, `BLOCKED SEND`, `DONE`), синхронное рандеву для небуферизованных каналов и слоты буфера с backpressure для буферизованных.
    - *`sync.Mutex` и Data Race*: Сравнение Go Data Race (`go -race`) и безопасной синхронизации через `sync.Mutex` (`mu.Lock()` / `defer mu.Unlock()`).

## Стек технологий

- **Фронтенд**: React 19, TypeScript, Vite 6
- **Редактор кода**: Monaco Editor (`@monaco-editor/react`)
- **Визуализация графа**: `@xyflow/react`, `@dagrejs/dagre`
- **Парсинг JS**: `acorn`
- **Иконки**: `lucide-react`

## Быстрый старт

### Требования

- Node.js 18+ и npm

### Установка и запуск в режиме разработки

```bash
npm install
npm run dev
```

Откройте локальный адрес, указанный в терминале (по умолчанию `http://localhost:5173`).

### Сборка и предпросмотр

```bash
npm run build
npm run preview
```

### Запуск через Docker Compose

Production-сборка (Nginx на порту `8080`):

```bash
docker compose up --build
```

Режим разработки с hot-reload (Vite на порту `5173`):

```bash
docker compose --profile dev up
```

## Структура проекта

```text
src/
├── App.tsx                     # Основное рабочее пространство и управление состоянием
├── components/
│   ├── CodeEditorPane.tsx      # Редактор Monaco с подсветкой активной строки и hotspots
│   ├── EventLoopVisualizer.tsx # Визуализация Event Loop и конкурентности по языкам
│   ├── PromiseTimelineView.tsx # Временная шкала для Promise.all/race/any/allSettled
│   ├── ThreadsMutexView.tsx    # Потоки, общий ресурс, мьютексы, Race Condition и Deadlock
│   ├── GoChannelsView.tsx      # Go горутины и буферизованные/небуферизованные каналы
│   ├── ExecutionGraph.tsx      # Интерактивный граф выполнения (React Flow + Dagre)
│   ├── PlaybackBar.tsx         # Панель пошагового воспроизведения и выбора скорости
│   └── VariableInspector.tsx   # Инспектор переменных, памяти и сложности
├── engine/
│   ├── index.ts                # Единая точка входа для анализа кода
│   ├── jsEngine.ts             # Движок выполнения JavaScript/TypeScript на базе AST
│   ├── universalEngine.ts      # Универсальный анализатор для Python, C++, Rust, Go, Java
│   ├── eventLoopData.ts        # Пошаговые сценарии и примеры Event Loop (JS/TS и Python)
│   ├── concurrencyData.ts      # Сценарии для Promise combinators, потоков/Deadlock и Go Channels
│   ├── complexityAnalyzer.ts   # Оценка временной/пространственной сложности и hotspots
│   ├── languageDetector.ts     # Автоматическое определение языка
│   ├── memoryModel.ts          # Модель состояния и памяти во время выполнения
│   ├── examples.ts             # Встроенные примеры алгоритмов
│   └── types.ts                # Основные типы TypeScript
└── i18n/
    └── index.tsx               # Локализация интерфейса (RU / EN)
```
