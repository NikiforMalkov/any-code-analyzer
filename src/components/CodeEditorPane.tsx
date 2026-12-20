import { useEffect, useRef } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type { ComplexityHotspot, ResolvedLanguage } from '../engine/types';
import { getMonacoLanguage } from '../engine/languageDetector';

interface CodeEditorPaneProps {
  code: string;
  language: ResolvedLanguage;
  activeLine?: number;
  hotspots: ComplexityHotspot[];
  breakpoints?: Set<number>;
  onToggleBreakpoint?: (line: number) => void;
  onChange: (value: string) => void;
}

export function CodeEditorPane({
  code,
  language,
  activeLine,
  hotspots,
  breakpoints,
  onToggleBreakpoint,
  onChange,
}: CodeEditorPaneProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);
  const onToggleBreakpointRef = useRef(onToggleBreakpoint);
  onToggleBreakpointRef.current = onToggleBreakpoint;

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    editor.onMouseDown((e: any) => {
      const targetType = e.target?.type;
      const lineNumber = e.target?.position?.lineNumber;
      if (
        lineNumber &&
        onToggleBreakpointRef.current &&
        (targetType === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
          targetType === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS)
      ) {
        onToggleBreakpointRef.current(lineNumber);
      }
    });
  };

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations = [];

    const bps = breakpoints ?? new Set<number>();
    for (const bpLine of bps) {
      newDecorations.push({
        range: new monaco.Range(bpLine, 1, bpLine, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-breakpoint-line',
          glyphMarginClassName: 'monaco-breakpoint-glyph',
          glyphMarginHoverMessage: { value: `Breakpoint · L${bpLine}` },
        },
      });
    }

    if (activeLine && activeLine > 0) {
      newDecorations.push({
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-active-line',
          glyphMarginClassName: bps.has(activeLine)
            ? 'monaco-breakpoint-glyph monaco-breakpoint-glyph--active'
            : 'monaco-active-glyph',
        },
      });
    }

    for (const h of hotspots) {
      newDecorations.push({
        range: new monaco.Range(h.line, 1, h.line, 1),
        options: {
          isWholeLine: false,
          after: {
            content: `  // ${h.complexity} — ${h.label}`,
            inlineClassName: 'monaco-complexity-inline',
          },
        },
      });
    }

    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      newDecorations
    );
  }, [activeLine, hotspots, code, breakpoints]);

  return (
    <div className="editor-container">
      <Editor
        height="100%"
        language={getMonacoLanguage(language)}
        value={code}
        theme="vs-dark"
        onChange={(val) => onChange(val ?? '')}
        onMount={handleMount}
        options={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13.5,
          lineHeight: 22,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          padding: { top: 14, bottom: 14 },
          glyphMargin: true,
          automaticLayout: true,
          tabSize: 2,
          renderLineHighlight: 'gutter',
        }}
      />
    </div>
  );
}
