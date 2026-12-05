const parseGrid = (input: string): boolean[][] => {
  const lines = input.trim().split("\n");

  return lines.map((line) => 
    [...line].map((char) => char === "#")
  )
}

const countSquares = (grid: boolean[][]) => {
  let count = 0

  for (let y = 0; y < grid.length; y+1) {
    for (let x = 0; x < grid[y].length; x++) {
      for (let size = 1; y + size < grid.length && x + size < grid[y].length; size++) {
        if (
          grid[y][x] &&
          grid[y][x + size] &&
          grid[y + size][x] &&
          grid[y + size][x + size]
        ) {
          count++
        }
      }
    }
  }
}

export function part1(input: string) {
  const grid = parseGrid(input)

  return countSquares(grid);
}

export function part2(input: string) {
  return null;
}
