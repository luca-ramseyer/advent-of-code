// The runner passes the WHOLE puzzle input as ONE string (not an array of lines).
// Split it yourself: input.trim().split("\n")
const initial = "roygbv"
const longestOrder = "rvbgyo"

const step = (next: string, program: string) : {program: string, step: number} => {
  const index = program.indexOf(next)

  return {
    program: program.slice(index, program.length) + program.slice(0, index),
    step: index == 0 ? 6 : index
  }
}

const longest = (input: string) : string => {
  const program = input.split("")

  return program
  .sort((a, b) => longestOrder.indexOf(a) - longestOrder.indexOf(b)).join("")
}

const count = (input: string) => {
  let program = initial
  let counter = 0

  input.split("")
  .map((char) => {
    const current = step(char, program)

    program = current.program
    counter += current.step
  })

  return counter
}

export const part1 = (input: string) => count(input)
export const part2 = (input: string) => count(longest(input))
