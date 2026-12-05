import "server-only";
import { codeToHtml } from "shiki";
import type { Lang } from "./days";

const SHIKI_LANG: Record<Lang, string> = { py: "python", ts: "typescript" };

/** Server-side highlighting with light + dark token colors as CSS variables. */
export function highlight(code: string, lang: Lang): Promise<string> {
  return codeToHtml(code, {
    lang: SHIKI_LANG[lang],
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
}
