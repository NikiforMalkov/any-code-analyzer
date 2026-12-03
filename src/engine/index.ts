import type { Locale } from '../i18n';
import { detectLanguage } from './languageDetector';
import { analyzeJavaScript } from './jsEngine';
import { analyzeUniversal } from './universalEngine';
import type { AnalysisResult, SupportedLanguage } from './types';

export function analyzeCode(
  code: string,
  preferredLanguage: SupportedLanguage = 'auto',
  locale: Locale = 'ru'
): AnalysisResult {
  const language = detectLanguage(code, preferredLanguage);

  if (language === 'javascript' || language === 'typescript') {
    const jsResult = analyzeJavaScript(code, language, locale);
    if (!jsResult.error) {
      return jsResult;
    }
    // Fallback to universal engine if JS parser hits unsupported syntax
    const fallback = analyzeUniversal(code, language, locale);
    return {
      ...fallback,
      error: jsResult.error,
    };
  }

  return analyzeUniversal(code, language, locale);
}
