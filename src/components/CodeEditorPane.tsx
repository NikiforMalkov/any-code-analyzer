import { useEffect, useRef } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type { ComplexityHotspot, ResolvedLanguage } from '../engine/types';
import { getMonacoLanguage } from '../engine/languageDetector';

interface CodeEditorPaneProps {
  code: string;
  language: ResolvedLanguage;
  activeLine?: number;
  hotspots: ComplexityHotspot[];
  onChange: (value: string) => void;
}

export function CodeEditorPane({
  code,
  language,
  activeLine,
  hotspots,
  onChange,
}: CodeEditorPaneProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
  };

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations = [];

    if (activeLine && activeLine > 0) {
      newDecorations.push({
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-active-line',
          glyphMarginClassName: 'monaco-active-glyph',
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
  }, [activeLine, hotspots, code]);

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
