// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\n")
const program = "roygbv"

export function part1(input: string) {
  const lines = input.trim().split("\n");
  return lines.length;
}

export function part2(input: string) {
  return null;
}
