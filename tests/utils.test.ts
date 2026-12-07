import {
  createTicksPerSecond,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import { hashGrid, hashGridBuffer } from '@/utils/GridHasher'
import { TimeManager } from '@/utils/TimeManager'
import { describe, expect, it } from 'bun:test'
import { Grid } from '@/core/Grid'

describe('GridHasher (FNV-1a 64-bit)', (): void =>
{
  it('matches standard FNV-1a 64-bit reference test vectors', (): void =>
  {
    const encoder = new TextEncoder()

    expect(hashGridBuffer(new Uint8Array(0))).toBe(0xcbf29ce484222325n)
    expect(hashGridBuffer(encoder.encode('a'))).toBe(0xaf63dc4c8601ec8cn)
    expect(hashGridBuffer(encoder.encode('foobar'))).toBe(0x85944171f73967e8n)
  })

  it('produces deterministic hashes sensitive to single-cell changes', (): void =>
  {
    const a = new Uint8Array([0, 1, 0, 1, 0, 0])
    const b = new Uint8Array([0, 1, 0, 1, 0, 0])
    const c = new Uint8Array([0, 1, 1, 1, 0, 0])

    expect(hashGridBuffer(a)).toBe(hashGridBuffer(b))
    expect(hashGridBuffer(a)).not.toBe(hashGridBuffer(c))
  })

  it('hashes the current Grid buffer and reflects swaps', (): void =>
  {
    const grid = new Grid(createGridWidth(3), createGridHeight(2))
    const emptyHash = hashGrid(grid)

    grid.setCell(1, 0, 1)
    const aliveHash = hashGrid(grid)

    expect(aliveHash).not.toBe(emptyHash)

    grid.setNextCell(2, 1, 1)
    expect(hashGrid(grid)).toBe(aliveHash)

    grid.swapBuffers()
    expect(hashGrid(grid)).not.toBe(aliveHash)
    expect(hashGrid(grid)).toBe(hashGridBuffer(new Uint8Array([0, 0, 0, 0, 0, 1])))
  })
})

describe('TimeManager', (): void =>
{
  it('computes initial step interval and validates maxStepsPerUpdate', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(10))

    expect(Number(manager.getTicksPerSecond())).toBe(10)
    expect(manager.getStepIntervalMs()).toBe(100)
    expect(manager.getAccumulatorMs()).toBe(0)

    expect((): void =>
    {
      new TimeManager(createTicksPerSecond(10), 0)
    }).toThrow(RangeError)
    expect((): void =>
    {
      new TimeManager(createTicksPerSecond(10), 1.5)
    }).toThrow(RangeError)
  })

  it('accumulates fractional time and emits fixed steps', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(10))

    expect(manager.advance(40)).toBe(0)
    expect(manager.getAccumulatorMs()).toBe(40)

    expect(manager.advance(70)).toBe(1)
    expect(manager.getAccumulatorMs()).toBe(10)

    expect(manager.advance(250)).toBe(2)
    expect(manager.getAccumulatorMs()).toBe(60)
  })

  it('caps catch-up steps at maxStepsPerUpdate to prevent spiral of death', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(10), 3)

    expect(manager.advance(1000)).toBe(3)
    expect(manager.getAccumulatorMs()).toBe(0)
  })

  it('rejects negative or non-finite deltaMs', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(10))

    expect((): void =>
    {
      manager.advance(-1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      manager.advance(Number.NaN)
    }).toThrow(RangeError)
    expect((): void =>
    {
      manager.advance(Number.POSITIVE_INFINITY)
    }).toThrow(RangeError)
  })

  it('adjusts speed dynamically and clamps excess accumulator', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(2), 2)

    expect(manager.advance(450)).toBe(0)
    expect(manager.getAccumulatorMs()).toBe(450)

    manager.setTicksPerSecond(createTicksPerSecond(10))

    expect(Number(manager.getTicksPerSecond())).toBe(10)
    expect(manager.getStepIntervalMs()).toBe(100)
    expect(manager.getAccumulatorMs()).toBe(200)
    expect(manager.advance(0)).toBe(2)
  })

  it('tracks monotonic timestamps via tick and resets cleanly', (): void =>
  {
    const manager = new TimeManager(createTicksPerSecond(20))

    expect((): void =>
    {
      manager.tick(Number.NaN)
    }).toThrow(RangeError)

    expect(manager.tick(1000)).toBe(0)
    expect(manager.tick(1000)).toBe(0)
    expect(manager.tick(990)).toBe(0)
    expect(manager.tick(1115)).toBe(2)
    expect(manager.getAccumulatorMs()).toBe(25)

    manager.reset()
    expect(manager.getAccumulatorMs()).toBe(0)
    expect(manager.tick(2000)).toBe(0)
  })
})
