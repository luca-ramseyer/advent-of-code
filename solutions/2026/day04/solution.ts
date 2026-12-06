// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\n")
const getMinsize = (line: string): number => {
let size = 1

    while (true) {
      let valid = true
      const arr = new Array(size)
      for (let char = 0; char < line.length; char++) {
        if (line[char] === "?") continue
        if (arr[char%size] === undefined || arr[char%size] === line[char]) {
          arr[char%size] = line[char]
        } else {
          valid = false
        }
      }
      if (valid) {
        return size
      } else {
        size++
      }
    }
}

export function part1(input: string) {
  const lines = input.trim().split("\n");

  const instructions = lines.map((line) => getMinsize(line))

  return instructions.reduceRight((prev, curr) => prev + curr)
}

export function part2(input: string) {
  const lines = input.trim().split("\n");
  const line = lines.join("")

  return getMinsize(line)
}
