import { LANGS, type Lang } from "./days";

type PerLang<T> = Record<Lang, T>;

// Languages worth committing: the buffer differs from the last saved file (if any)
// AND from the untouched starter template. Untouched languages never get a file.
export function langsToSave(buffers: PerLang<string>, saved: PerLang<string | null>, templates: PerLang<string>): Lang[] {
  return LANGS.filter((l) => buffers[l] !== (saved[l] ?? null) && buffers[l] !== templates[l]);
}
