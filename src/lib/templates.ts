import type { Lang } from "./days";

// Starting code for a day that has no saved solution yet. Not a puzzle solution.
export const TEMPLATES: Record<Lang, string> = {
  py: `def part1(input: str):
    lines = input.strip().splitlines()
    return len(lines)


def part2(input: str):
    return None
`,
  ts: `export function part1(input: string) {
  const lines = input.trim().split("\\n");
  return lines.length;
}

export function part2(input: string) {
  return null;
}
`,
};
