// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\n")
export function part1(input: string) {
  const lines = input.trim().split("\n");

  let test

  lines.forEach((line) => {
    
    let size = 1
    let ok = true

    while (ok) {
      const arr = new Array(size)
      for (let char = 0; char < line.length; char++) {
        if (arr[char] === undefined || arr[char] === line[char]) {
          arr[char] = line[char]
          test = arr[char]
        }
        else {
          ok = false
          break
        }
      }
      break
    }
  })
  return test
}

export function part2(input: string) {
  return null;
}
