"use client";

import { LocaleSwitcher } from "@weglot/translate-react/react";
import {
  apiLocales,
  sourceLocale,
} from "@weglot/translate-react/virtual/config";

function getLanguageLabel(code: string) {
  try {
    const label = new Intl.DisplayNames([code], { type: "language" }).of(code);
    return label || code;
  } catch {
    return code;
  }
}

export function LanguageSwitcher() {
  const targetLocales = Object.keys(apiLocales);
  if (targetLocales.length === 0) return null;

  const locales = [sourceLocale, ...targetLocales].map((code) => ({
    code,
    label: getLanguageLabel(code),
  }));

  return <LocaleSwitcher locales={locales} />;
}
