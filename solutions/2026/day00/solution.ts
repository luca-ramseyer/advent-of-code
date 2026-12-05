// Template / demo day. Not a real puzzle solution.
// Convention: export part1(input) and part2(input); both get the raw input as one string.
// console.log output shows up in the run log. Async functions work too.

export function part1(input: string) {
  const lines = input.trim().split("\n");
  console.log(`hello from TypeScript, got ${lines.length} lines`);
  return lines.length;
}

export const part2 = async (input: string) =>
  input
    .trim()
    .split("\n")
    .reduce((sum, line) => sum + line.length, 0);
