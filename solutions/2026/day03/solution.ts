const parseGrid = (input: string): {grid: boolean[][], trueGrid: Set<string>} => {
  const lines = input.trim().split("\n");
  const trueGrid = new Set<string>()

  return {
    grid: lines.map((line) => [...line].map((char) => char === "#")),
    trueGrid: trueGrid
  }
}

const countSquares = (grid: boolean[][]) => {
  let count = 0

  for (let y = 0; y < grid.length; y++) {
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

  return count
}

export function part1(input: string) {
  const grid = parseGrid(input)

  return countSquares(grid.grid);
}

export function part2(input: string) {
  return null;
}
