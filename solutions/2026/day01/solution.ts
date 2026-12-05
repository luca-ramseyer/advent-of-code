// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\n")
export function part1(input: string) {
  const lines = input.trim().split("\n");

  const counts = new Map<number, number>();

  lines.forEach((line) => {
    const value = parseInt(line)

    const current = counts.get(value) ?? 0;

    counts.set(value, current+1)
  })

  let result = 1

  const sorted = [...counts.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3)
  .map(([value, _]) => result = result * value)

  return result;
}

export function part2(input: string) {
  const lines = input.trim().split("\n");

  const counts = new Map<number, number>();

  lines.forEach((line) => {
    const value = parseInt(line)

    const current = counts.get(value) ?? 0;

    counts.set(value, current+1)
  })

  let result = 1

  const sorted = [...counts.entries()]
  .sort((a, b) => a[1] - b[1])
  .slice(0, 3)
  .map(([value, _]) => result = result * value)

  return result;
}