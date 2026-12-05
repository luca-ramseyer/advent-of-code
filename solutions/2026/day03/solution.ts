const parseGrid = (input: string): {grid: boolean[][], trueGrid: Set<string>} => {
  const lines = input.trim().split("\n");
  const trueGrid = new Set<string>()

  const grid = lines.map((line, y) => (
      [...line].map((char, x) => {
        if (char === "#"){
          trueGrid.add(`${x}.${y}`)
        }

        return char === "#"
      })
    )
  )

  return {
    grid: grid,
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

const countRotatedSquares = (trueGrid: Set<string>) => {
  let count = 0;

  const points = [...trueGrid].map(point => point.split(".").map(Number))

  for (const [ax, ay] of points) {
    for (const [bx, by] of points) {
      if (ax === bx && ay === by) continue

      const deltax = bx - ax
      const deltay = by - ay

      const rx = -deltay
      const ry = deltax

      const cx = bx + rx
      const cy = by + ry

      const dx = ax + rx
      const dy = ay + ry

      if(
        trueGrid.has(`${cx}.${cy}`) &&
        trueGrid.has(`${dx}.${dy}`)
      ) {
        count++
      }
    }
  }

  return count / 4
}

export function part1(input: string) {
  const grids = parseGrid(input)

  return countSquares(grids.grid);
}

export function part2(input: string) {
  const grids = parseGrid(input)

  return countRotatedSquares(grids.trueGrid);
}
