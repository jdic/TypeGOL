import { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
import type { IBoundaryStrategy, IRuleStrategy } from '@/types/global'
import { CustomBSRule, parseRuleNotation } from '@/rules/CustomBSRule'
import { createGridHeight, createGridWidth } from '@/types/global'
import { HighLifeRule } from '@/rules/HighLifeRule'
import { ConwayRule } from '@/rules/ConwayRule'
import { describe, expect, it } from 'bun:test'
import { Grid } from '@/core/Grid'

/**
 * Carga un patrón ASCII (`'#'` = viva, `'.'` = muerta) en un `Grid`.
 */
const loadAsciiGrid = (rows: readonly string[]): Grid =>
{
  const width = rows[0]?.length ?? 0
  const grid = new Grid(createGridWidth(width), createGridHeight(rows.length))

  for (let y = 0; y < rows.length; y += 1)
  {
    const row = rows[y] ?? ''

    for (let x = 0; x < width; x += 1)
    {
      grid.setCell(x, y, row[x] === '#' ? 1 : 0)
    }
  }

  return grid
}

/**
 * Convierte el estado actual del tablero a filas ASCII para aserciones legibles.
 */
const readAsciiGrid = (grid: Grid): string[] =>
{
  const rows: string[] = []

  for (let y = 0; y < grid.height; y += 1)
  {
    let row = ''

    for (let x = 0; x < grid.width; x += 1)
    {
      row += grid.getCell(x, y) === 1 ? '#' : '.'
    }

    rows.push(row)
  }

  return rows
}

/**
 * Avanza un número de generaciones sobre `grid` usando regla y bordes dados.
 */
const advanceGenerations = (
  grid: Grid,
  rule: IRuleStrategy,
  boundary: IBoundaryStrategy,
  generations: number,
): void =>
{
  for (let step = 0; step < generations; step += 1)
  {
    const rawBuffer = grid.getRawBuffer()

    for (let y = 0; y < grid.height; y += 1)
    {
      for (let x = 0; x < grid.width; x += 1)
      {
        const currentState = grid.getCell(x, y)
        const neighbors = boundary.countAliveNeighbors(
          rawBuffer,
          x,
          y,
          grid.width,
          grid.height,
        )
        const nextState = rule.computeNextState(currentState, neighbors)
        grid.setNextCell(x, y, nextState)
      }
    }

    grid.swapBuffers()
  }
}

describe('ConwayRule (B3/S23)', (): void =>
{
  const rule = new ConwayRule()

  it('exposes B3/S23 notation', (): void =>
  {
    expect(rule.notation).toBe('B3/S23')
  })

  it('matches the complete truth table for neighbor counts 0..8 and out-of-range', (): void =>
  {
    const expectedDead = [0, 0, 0, 1, 0, 0, 0, 0, 0]
    const expectedAlive = [0, 0, 1, 1, 0, 0, 0, 0, 0]

    for (let n = 0; n <= 8; n += 1)
    {
      expect(rule.computeNextState(0, n)).toBe(expectedDead[n] === 1 ? 1 : 0)
      expect(rule.computeNextState(1, n)).toBe(expectedAlive[n] === 1 ? 1 : 0)
    }

    expect(rule.computeNextState(0, -1)).toBe(0)
    expect(rule.computeNextState(1, -1)).toBe(0)
    expect(rule.computeNextState(0, 9)).toBe(0)
    expect(rule.computeNextState(1, 9)).toBe(0)
  })
})

describe('HighLifeRule (B36/S23)', (): void =>
{
  const rule = new HighLifeRule()
  const conway = new ConwayRule()

  it('exposes B36/S23 notation', (): void =>
  {
    expect(rule.notation).toBe('B36/S23')
  })

  it('matches the complete truth table and differs from Conway at 6 neighbors on dead cells', (): void =>
  {
    const expectedDead = [0, 0, 0, 1, 0, 0, 1, 0, 0]
    const expectedAlive = [0, 0, 1, 1, 0, 0, 0, 0, 0]

    for (let n = 0; n <= 8; n += 1)
    {
      expect(rule.computeNextState(0, n)).toBe(expectedDead[n] === 1 ? 1 : 0)
      expect(rule.computeNextState(1, n)).toBe(expectedAlive[n] === 1 ? 1 : 0)
    }

    expect(rule.computeNextState(0, 6)).toBe(1)
    expect(conway.computeNextState(0, 6)).toBe(0)
    expect(rule.computeNextState(1, 9)).toBe(0)
  })
})

describe('CustomBSRule and parseRuleNotation', (): void =>
{
  it('parses and normalizes lowercase, whitespace, duplicate, and unsorted digits', (): void =>
  {
    const parsed = parseRuleNotation('  b633/s322  ')

    expect(parsed.notation).toBe('B36/S23')
    expect(parsed.birthMask).toBe((1 << 3) | (1 << 6))
    expect(parsed.survivalMask).toBe((1 << 2) | (1 << 3))
  })

  it('supports standard and edge B/S notations', (): void =>
  {
    const conway = new CustomBSRule('B3/S23')
    const seeds = new CustomBSRule('B2/S')
    const empty = new CustomBSRule('B/S')

    expect(conway.notation).toBe('B3/S23')
    expect(conway.computeNextState(0, 3)).toBe(1)
    expect(conway.computeNextState(1, 2)).toBe(1)

    expect(seeds.notation).toBe('B2/S')
    expect(seeds.computeNextState(0, 2)).toBe(1)
    expect(seeds.computeNextState(1, 2)).toBe(0)

    expect(empty.notation).toBe('B/S')
    expect(empty.computeNextState(0, 3)).toBe(0)
    expect(empty.computeNextState(1, 2)).toBe(0)
  })

  it('rejects malformed rule notations with SyntaxError', (): void =>
  {
    const invalidInputs = [
      '',
      'B9/S23',
      'B3/S29',
      'B3S23',
      'S23/B3',
      'Bhola/Smundo',
    ]

    for (const invalid of invalidInputs)
    {
      expect((): void =>
      {
        new CustomBSRule(invalid)
      }).toThrow(SyntaxError)
    }
  })
})

describe('Deterministic patterns under ConwayRule', (): void =>
{
  const conway = new ConwayRule()

  it('keeps Block still-life unchanged across generations', (): void =>
  {
    const initial = [
      '....',
      '.##.',
      '.##.',
      '....',
    ]
    const grid = loadAsciiGrid(initial)

    advanceGenerations(grid, conway, new BoundedBoundary(), 5)

    expect(readAsciiGrid(grid)).toEqual(initial)
  })

  it('oscillates Blinker with period 2', (): void =>
  {
    const horizontal = [
      '.....',
      '.....',
      '.###.',
      '.....',
      '.....',
    ]
    const vertical = [
      '.....',
      '..#..',
      '..#..',
      '..#..',
      '.....',
    ]
    const grid = loadAsciiGrid(horizontal)
    const boundary = new BoundedBoundary()

    advanceGenerations(grid, conway, boundary, 1)
    expect(readAsciiGrid(grid)).toEqual(vertical)

    advanceGenerations(grid, conway, boundary, 1)
    expect(readAsciiGrid(grid)).toEqual(horizontal)
  })

  it('translates Glider by (+1, +1) every 4 generations on bounded grid', (): void =>
  {
    const initial = [
      '.#....',
      '..#...',
      '###...',
      '......',
      '......',
      '......',
    ]
    const shifted = [
      '......',
      '..#...',
      '...#..',
      '.###..',
      '......',
      '......',
    ]
    const grid = loadAsciiGrid(initial)

    advanceGenerations(grid, conway, new BoundedBoundary(), 4)

    expect(readAsciiGrid(grid)).toEqual(shifted)
  })

  it('returns Glider to its exact initial position after 20 generations on a 5x5 torus', (): void =>
  {
    const initial = [
      '.#...',
      '..#..',
      '###..',
      '.....',
      '.....',
    ]
    const grid = loadAsciiGrid(initial)

    advanceGenerations(grid, conway, new ToroidalBoundary(), 20)

    expect(readAsciiGrid(grid)).toEqual(initial)
  })
})
