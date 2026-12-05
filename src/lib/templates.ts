import type { Lang } from "./days";

// Starting code for a day that has no saved solution yet. Not a puzzle solution.
export const TEMPLATES: Record<Lang, string> = {
  py: `# The runner passes the WHOLE puzzle input as ONE string (not a list of lines).
# Split it yourself: input.strip().splitlines()
def part1(input: str):
    lines = input.strip().splitlines()
    return len(lines)


def part2(input: str):
    return None
`,
  ts: `// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\\n")
export function part1(input: string) {
  const lines = input.trim().split("\\n");
  return lines.length;
}

export function part2(input: string) {
  return null;
}
`,
};
