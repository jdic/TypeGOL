import { createGenerationCount, createHistoryCapacity } from '@/types/global'
import { SimulationStateService } from '@/services/SimulationStateService'
import { HistoryService } from '@/services/HistoryService'
import { hashGridBuffer } from '@/utils/GridHasher'
import { describe, expect, it } from 'bun:test'

describe('SimulationStateService', (): void =>
{
  it('initializes in IDLE status with generation 0 and validates initial alive cells', (): void =>
  {
    const state = new SimulationStateService(12)

    expect(state.getStatus()).toBe('IDLE')
    expect(Number(state.getGeneration())).toBe(0)
    expect(state.getAliveCells()).toBe(12)
    expect(state.getCyclePeriod()).toBeUndefined()

    expect((): void =>
    {
      new SimulationStateService(-1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      new SimulationStateService(1.5)
    }).toThrow(RangeError)
  })

  it('tracks generation steps and transitions automatically to EXTINCT at zero population', (): void =>
  {
    const state = new SimulationStateService(5)
    state.setStatus('RUNNING')

    state.recordStep(3)
    expect(Number(state.getGeneration())).toBe(1)
    expect(state.getAliveCells()).toBe(3)
    expect(state.getStatus()).toBe('RUNNING')

    state.recordStep(0)
    expect(Number(state.getGeneration())).toBe(2)
    expect(state.getAliveCells()).toBe(0)
    expect(state.getStatus()).toBe('EXTINCT')
    expect(state.getCyclePeriod()).toBeUndefined()

    expect((): void =>
    {
      state.recordStep(-1)
    }).toThrow(RangeError)
  })

  it('manages STABILIZED status and cyclePeriod lifecycle', (): void =>
  {
    const state = new SimulationStateService(3)

    state.setStatus('STABILIZED')
    state.setCyclePeriod(2)
    expect(state.getStatus()).toBe('STABILIZED')
    expect(state.getCyclePeriod()).toBe(2)

    state.setStatus('PAUSED')
    expect(state.getCyclePeriod()).toBeUndefined()

    expect((): void =>
    {
      state.setCyclePeriod(0)
    }).toThrow(RangeError)
    expect((): void =>
    {
      state.setCyclePeriod(1.5)
    }).toThrow(RangeError)

    state.setCyclePeriod(undefined)
    expect(state.getCyclePeriod()).toBeUndefined()
  })

  it('restores generation from terminal and active states and resets cleanly', (): void =>
  {
    const state = new SimulationStateService(4)
    state.setStatus('STABILIZED')
    state.setCyclePeriod(2)

    state.restoreGeneration(createGenerationCount(3), 7)
    expect(Number(state.getGeneration())).toBe(3)
    expect(state.getAliveCells()).toBe(7)
    expect(state.getStatus()).toBe('PAUSED')
    expect(state.getCyclePeriod()).toBeUndefined()

    state.setStatus('RUNNING')
    state.restoreGeneration(createGenerationCount(2), 5)
    expect(state.getStatus()).toBe('RUNNING')

    state.reset(10)
    expect(state.getStatus()).toBe('IDLE')
    expect(Number(state.getGeneration())).toBe(0)
    expect(state.getAliveCells()).toBe(10)
    expect(state.getCyclePeriod()).toBeUndefined()

    expect((): void =>
    {
      state.restoreGeneration(createGenerationCount(1), -2)
    }).toThrow(RangeError)
    expect((): void =>
    {
      state.reset(-1)
    }).toThrow(RangeError)
  })
})

describe('HistoryService', (): void =>
{
  it('validates gridSize and handles zero capacity cleanly', (): void =>
  {
    expect((): void =>
    {
      new HistoryService(createHistoryCapacity(4), 0)
    }).toThrow(RangeError)

    const history = new HistoryService(createHistoryCapacity(0), 4)
    const buffer = new Uint8Array([1, 0, 1, 0])

    expect(history.record(hashGridBuffer(buffer), buffer)).toEqual({ detected: false })
    expect(history.canUndo()).toBe(false)
    expect(history.undo(new Uint8Array(4))).toBe(false)
  })

  it('detects period-1 still-life and period-2 oscillator cycles', (): void =>
  {
    const history = new HistoryService(createHistoryCapacity(8), 4)
    const stateA = new Uint8Array([1, 1, 0, 0])
    const stateB = new Uint8Array([0, 0, 1, 1])

    expect(history.record(hashGridBuffer(stateA), stateA)).toEqual({ detected: false })
    expect(history.record(hashGridBuffer(stateA), stateA)).toEqual({ detected: true, period: 1 })

    history.clear()
    expect(history.canUndo()).toBe(false)

    expect(history.record(hashGridBuffer(stateA), stateA)).toEqual({ detected: false })
    expect(history.record(hashGridBuffer(stateB), stateB)).toEqual({ detected: false })
    expect(history.record(hashGridBuffer(stateA), stateA)).toEqual({ detected: true, period: 2 })
  })

  it('ignores hash collisions when snapshots differ byte-by-byte', (): void =>
  {
    const history = new HistoryService(createHistoryCapacity(4), 4)
    const stateA = new Uint8Array([1, 0, 0, 0])
    const stateB = new Uint8Array([0, 1, 0, 0])
    const collidingHash = 0x123456789abcdef0n

    expect(history.record(collidingHash, stateA)).toEqual({ detected: false })
    expect(history.record(collidingHash, stateB)).toEqual({ detected: false })
    expect(history.record(collidingHash, stateA)).toEqual({ detected: true, period: 2 })
  })

  it('supports zero-allocation undo across ring buffer wraparound', (): void =>
  {
    const history = new HistoryService(createHistoryCapacity(3), 4)
    const s0 = new Uint8Array([1, 0, 0, 0])
    const s1 = new Uint8Array([0, 1, 0, 0])
    const s2 = new Uint8Array([0, 0, 1, 0])
    const s3 = new Uint8Array([0, 0, 0, 1])

    history.record(hashGridBuffer(s0), s0)
    expect(history.canUndo()).toBe(false)

    history.record(hashGridBuffer(s1), s1)
    history.record(hashGridBuffer(s2), s2)
    history.record(hashGridBuffer(s3), s3)

    // Mutar los arreglos originales confirma que el ring buffer copió los bytes en sitio
    s1.fill(0)
    s2.fill(0)

    const target = new Uint8Array(4)

    expect(history.canUndo()).toBe(true)
    expect(history.undo(target)).toBe(true)
    expect(Array.from(target)).toEqual([0, 0, 1, 0])

    expect(history.undo(target)).toBe(true)
    expect(Array.from(target)).toEqual([0, 1, 0, 0])

    // Solo quedan 3 slots en el historial (s0 fue sobrescrito por s3), por lo que ya no hay previo
    expect(history.canUndo()).toBe(false)
    expect(history.undo(target)).toBe(false)
  })

  it('detects cycles without snapshots when snapshotsEnabled is false or buffer is omitted', (): void =>
  {
    const hashOnly = new HistoryService(createHistoryCapacity(4), 4, false)
    const s0 = new Uint8Array([1, 1, 0, 0])
    const s1 = new Uint8Array([0, 0, 1, 1])

    expect(hashOnly.snapshotsEnabled).toBe(false)
    expect(hashOnly.record(hashGridBuffer(s0), s0)).toEqual({ detected: false })
    expect(hashOnly.record(hashGridBuffer(s1), s1)).toEqual({ detected: false })
    expect(hashOnly.record(hashGridBuffer(s0), s0)).toEqual({ detected: true, period: 2 })
    expect(hashOnly.canUndo()).toBe(false)
    expect(hashOnly.undo(new Uint8Array(4))).toBe(false)

    const mixed = new HistoryService(createHistoryCapacity(4), 4, true)
    mixed.record(10n, s0)
    mixed.record(20n)
    expect(mixed.canUndo()).toBe(true)
    mixed.record(30n, s1)
    // El slot inmediatamente anterior no tenía snapshot
    expect(mixed.canUndo()).toBe(false)
  })

  it('validates buffer lengths on record and undo', (): void =>
  {
    const history = new HistoryService(createHistoryCapacity(4), 4)

    expect((): void =>
    {
      history.record(1n, new Uint8Array(3))
    }).toThrow(RangeError)

    expect((): void =>
    {
      history.undo(new Uint8Array(5))
    }).toThrow(RangeError)
  })
})
