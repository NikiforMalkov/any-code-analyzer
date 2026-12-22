# Any Code Analyzer

**English** | [Русский](./README.ru.md)

An interactive web application for visualizing code execution as a control-flow graph, stepping through execution with a live variable/memory inspector, and estimating algorithmic time and space complexity.

## Screenshots

### Code Analyzer & Execution Graph
![Code Analyzer & Execution Graph](./docs/screenshots/analyzer.png)

### Event Loop & Concurrency Visualizer
![Event Loop & Concurrency Visualizer](./docs/screenshots/event-loop.png)

### Memory & GC Visualizer
![Memory & GC Visualizer](./docs/screenshots/gc-memory.png)

## Features

- **Interactive Execution Graph**: Builds a visual flow graph of statements, branches, loops, and function calls using React Flow (`@xyflow/react`) and Dagre (`@dagrejs/dagre`). Click any node to jump to its execution step.
- **Step-by-Step Playback**: Play, pause, step forward/backward, reset, and adjust playback speed while the active line is highlighted in the editor and the active node is highlighted in the graph.
- **Live Variable & Memory Inspector**: Inspect variable states, call stack / memory snapshots, and execution output at every step.
- **Time & Space Complexity Analysis**: Estimates Big-O time and space complexity and highlights complexity hotspots directly in the code editor.
- **Multi-Language Support with Auto-Detection**:
  - **JavaScript / TypeScript**: Real AST-based parsing and execution via `acorn`.
  - **Python, C++, Rust, Go, Java**: Universal structural analyzer and step-by-step execution model.
- **Built-in Examples**: Quick-load algorithm presets (e.g., Bubble Sort, Binary Search, recursive Fibonacci).
- **Event Loop & Concurrency Visualizer (Grouped by Language)**: Dedicated **Event Loop** mode in the header organized by language with concurrency profile badges (highlighting core mechanisms and language caveats):
  - **JavaScript / TypeScript**:
    - *Event Loop*: Visualizes **Call Stack**, **Web APIs / Timers**, **Microtask Queue**, and **Macrotask Queue** (`Promise vs setTimeout`, `TypeScript async/await`).
    - *Promise Combinators*: Interactive execution timeline for `Promise.all` (fail-fast), `Promise.race` (timeout), `Promise.any` (first fulfilled), and `Promise.allSettled`.
  - **Python**:
    - *`asyncio` Event Loop*: Cooperative multitasking with **Running Coroutine**, **I/O Selector & Timers (`_scheduled`)**, **Ready Queue (`loop._ready`)**, and **Suspended Tasks (`await`)**.
    - *Threads, Race Condition & Deadlock*: Step-by-step visualization of two threads, shared memory, and mutexes (`Race Condition / Lost Update`, `Mutex Fix`, and `AB-BA Deadlock`).
  - **Go**:
    - *Goroutines & Channels*: Visualizes goroutine states (`RUNNING`, `BLOCKED SEND`, `DONE`) with synchronous handoff on unbuffered channels and FIFO buffer slots / backpressure on buffered channels.
    - *`sync.Mutex` & Data Race*: Demonstrates Go Data Race (`go -race`) vs safe synchronization with `sync.Mutex` (`mu.Lock()` / `defer mu.Unlock()`).

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6
- **Code Editor**: Monaco Editor (`@monaco-editor/react`)
- **Graph Visualization**: `@xyflow/react`, `@dagrejs/dagre`
- **JS Parsing**: `acorn`
- **Icons**: `lucide-react`

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation & Development

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal (by default `http://localhost:5173`).

### Build & Preview

```bash
npm run build
npm run preview
```

### Docker Compose

Run the production build (Nginx on port `8080`):

```bash
docker compose up --build
```

Run in development mode with hot reload (Vite on port `5173`):

```bash
docker compose --profile dev up
```

## Project Structure

```text
src/
├── App.tsx                     # Main split-pane workspace and state management
├── components/
│   ├── CodeEditorPane.tsx      # Monaco editor with active-line & hotspot highlights
│   ├── EventLoopVisualizer.tsx # Language-grouped Event Loop & Concurrency visualizer
│   ├── PromiseTimelineView.tsx # Visual timeline for Promise.all/race/any/allSettled
│   ├── ThreadsMutexView.tsx    # Threads, shared memory, mutexes, race condition & deadlock
│   ├── GoChannelsView.tsx      # Go goroutines and buffered/unbuffered channels
│   ├── ExecutionGraph.tsx      # Interactive React Flow + Dagre execution graph
│   ├── PlaybackBar.tsx         # Step-by-step playback controls and speed selector
│   └── VariableInspector.tsx   # Live variables, memory, and complexity panel
├── engine/
│   ├── index.ts                # Unified analysis entry point
│   ├── jsEngine.ts             # AST-based JavaScript/TypeScript execution engine
│   ├── universalEngine.ts      # Universal analyzer for Python, C++, Rust, Go, Java
│   ├── eventLoopData.ts        # Step-by-step JS/TS & Python asyncio Event Loop scenarios
│   ├── concurrencyData.ts      # Scenarios for Promise combinators, Threads/Deadlock & Go Channels
│   ├── complexityAnalyzer.ts   # Time/space complexity estimator and hotspot detector
│   ├── languageDetector.ts     # Automatic language detection
│   ├── memoryModel.ts          # Runtime state and memory representation
│   ├── examples.ts             # Built-in algorithm examples
│   └── types.ts                # Core TypeScript types
└── i18n/
    └── index.tsx               # English and Russian localization
```
