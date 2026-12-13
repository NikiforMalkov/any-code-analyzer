import type { ResolvedLanguage, SupportedLanguage } from './types';

export function detectLanguage(
  code: string,
  preferred: SupportedLanguage
): ResolvedLanguage {
  if (preferred !== 'auto') return preferred;

  const trimmed = code.trim();
  if (!trimmed) return 'javascript';

  // PHP signals
  if (
    /<\?php/.test(trimmed) ||
    /\$[a-zA-Z_]\w*\s*=/.test(trimmed) ||
    /\becho\s+/.test(trimmed)
  ) {
    return 'php';
  }

  // Python signals
  if (
    /\bdef\s+\w+\s*\([^)]*\)\s*:/.test(trimmed) ||
    /\bfor\s+\w+\s+in\s+/.test(trimmed) ||
    /\belif\b/.test(trimmed) ||
    /\bprint\s*\(/.test(trimmed) && !/;/.test(trimmed)
  ) {
    return 'python';
  }

  // C++ signals
  if (
    /#include\s*</.test(trimmed) ||
    /\bstd::/.test(trimmed) ||
    /\bcout\s*<</.test(trimmed) ||
    /\bvector\s*</.test(trimmed)
  ) {
    return 'cpp';
  }

  // Rust signals
  if (
    /\bfn\s+\w+\s*\(/.test(trimmed) &&
    (/\blet\s+mut\b/.test(trimmed) || /\bprintln!/.test(trimmed) || /->\s*\w+/.test(trimmed))
  ) {
    return 'rust';
  }

  // Go signals
  if (
    /\bpackage\s+\w+/.test(trimmed) ||
    /\bfunc\s+\w+\s*\(/.test(trimmed) ||
    /\bfmt\.Print/.test(trimmed) ||
    /:=/.test(trimmed)
  ) {
    return 'go';
  }

  // Java signals
  if (
    /\bpublic\s+(static\s+)?(class|void|int|String)\b/.test(trimmed) ||
    /\bSystem\.out\.print/.test(trimmed)
  ) {
    return 'java';
  }

  // TypeScript signals
  if (
    /:\s*(number|string|boolean|any|void|unknown)\b/.test(trimmed) ||
    /\binterface\s+\w+/.test(trimmed) ||
    /\btype\s+\w+\s*=/.test(trimmed)
  ) {
    return 'typescript';
  }

  return 'javascript';
}

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  auto: 'Автоопределение',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  php: 'PHP',
  cpp: 'C++',
  java: 'Java',
  go: 'Go',
  rust: 'Rust',
};

export function getMonacoLanguage(lang: ResolvedLanguage): string {
  switch (lang) {
    case 'cpp':
      return 'cpp';
    case 'typescript':
      return 'typescript';
    case 'python':
      return 'python';
    case 'php':
      return 'php';
    case 'java':
      return 'java';
    case 'go':
      return 'go';
    case 'rust':
      return 'rust';
    default:
      return 'javascript';
  }
}
