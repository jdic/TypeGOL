import {
  type SimulationMetrics,
  type IRenderService,
  type IReadonlyGrid,
  type ParsedPattern,
  createGenerationCount,
  createTicksPerSecond,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
import { SimulationEngine } from '@/core/SimulationEngine'
import { ConfigBuilder } from '@/config/ConfigBuilder'
import { SIMULATION_LIMITS } from '@/config/defaults'
import { HighLifeRule } from '@/rules/HighLifeRule'
import { describe, expect, it } from 'bun:test'

/**
 * Renderizador de prueba para verificar inversión de dependencias sin E/S real.
 */
class MockRenderService implements IRenderService
{
  public initCalls = 0
  public disposeCalls = 0
  public readonly renderedFrames: SimulationMetrics[] = []

  /**
   * Registra la inicialización del renderizador.
   */
  public init(): void
  {
    this.initCalls += 1
  }

  /**
   * Registra las métricas de cada fotograma emitido por el motor.
   */
  public render(_grid: IReadonlyGrid, metrics: SimulationMetrics): void
  {
    this.renderedFrames.push(metrics)
  }

  /**
   * Registra la liberación de recursos del renderizador.
   */
  public dispose(): void
  {
    this.disposeCalls += 1
  }
}

describe('SimulationEngine integration', (): void =>
{
  it('initializes renderer, exposes read-only state, and disposes cleanly', (): void =>
  {
    const renderer = new MockRenderService()
    const config = new ConfigBuilder()
      .withDimensions(6, 5)
      .withTicksPerSecond(10)
      .build()
    const engine = new SimulationEngine(config, { renderService: renderer })

    expect(renderer.initCalls).toBe(1)
    expect(Number(engine.getGrid().width)).toBe(6)
    expect(Number(engine.getGrid().height)).toBe(5)
    expect(engine.getRule().notation).toBe('B3/S23')
    expect(engine.getBoundary().type).toBe('toroidal')
    expect(engine.getMetrics()).toEqual({
      status: 'IDLE',
      generation: createGenerationCount(0),
      aliveCells: 0,
      ticksPerSecond: createTicksPerSecond(10),
    })

    engine.dispose()
    expect(renderer.disposeCalls).toBe(1)
  })

  it('detects still-life (Block period 1) and oscillator (Blinker period 2) stabilization', (): void =>
  {
    const config = new ConfigBuilder()
      .withDimensions(5, 5)
      .withBoundaryType('bounded')
      .build()
    const engine = new SimulationEngine(config)

    engine.loadCoordinates([
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ])
    engine.step()

    expect(engine.getMetrics().status).toBe('STABILIZED')
    expect(engine.getMetrics().cyclePeriod).toBe(1)
    expect(Number(engine.getMetrics().generation)).toBe(1)

    engine.loadCoordinates([
      [1, 2],
      [2, 2],
      [3, 2],
    ])
    engine.step()
    expect(engine.getMetrics().status).toBe('IDLE')
    expect(engine.getMetrics().cyclePeriod).toBeUndefined()

    engine.step()
    expect(engine.getMetrics().status).toBe('STABILIZED')
    expect(engine.getMetrics().cyclePeriod).toBe(2)
    expect(Number(engine.getMetrics().generation)).toBe(2)
  })

  it('detects Glider period-20 cycle on a 5x5 torus and stops on extinction', (): void =>
  {
    const renderer = new MockRenderService()
    const config = new ConfigBuilder()
      .withDimensions(5, 5)
      .withTicksPerSecond(10)
      .withHistoryCapacity(64)
      .build()
    const engine = new SimulationEngine(config, { renderService: renderer })

    engine.loadCoordinates([
      [1, 0],
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ])
    engine.start()

    const executed = engine.update(2500)
    expect(executed).toBe(5)
    expect(engine.getMetrics().status).toBe('RUNNING')

    for (let i = 0; i < 4; i += 1)
    {
      engine.update(500)
    }

    expect(Number(engine.getMetrics().generation)).toBe(20)
    expect(engine.getMetrics().status).toBe('STABILIZED')
    expect(engine.getMetrics().cyclePeriod).toBe(20)
    expect(engine.update(500)).toBe(0)

    engine.loadCoordinates([[2, 2]])
    engine.start()
    const ticksBeforeExtinct = engine.tick(1000) + engine.tick(1500)
    expect(ticksBeforeExtinct).toBe(1)
    expect(engine.getMetrics().status).toBe('EXTINCT')

    engine.step()
    engine.start()
    engine.togglePause()
    expect(engine.getMetrics().status).toBe('EXTINCT')
    expect(engine.tick(2000)).toBe(0)
  })

  it('manages pause, resume, togglePause, undo, reset, and clear', (): void =>
  {
    const config = new ConfigBuilder()
      .withDimensions(5, 5)
      .withBoundaryType('bounded')
      .build()
    const engine = new SimulationEngine(config)

    engine.loadCoordinates([
      [1, 2],
      [2, 2],
      [3, 2],
    ])
    expect(engine.canUndo()).toBe(false)
    expect(engine.undo()).toBe(false)

    engine.togglePause()
    expect(engine.getMetrics().status).toBe('RUNNING')
    engine.pause()
    expect(engine.getMetrics().status).toBe('PAUSED')
    engine.resume()
    expect(engine.getMetrics().status).toBe('RUNNING')
    engine.togglePause()
    expect(engine.getMetrics().status).toBe('PAUSED')

    engine.step()
    expect(Number(engine.getMetrics().generation)).toBe(1)
    expect(engine.getGrid().getCell(2, 1)).toBe(1)
    expect(engine.canUndo()).toBe(true)

    expect(engine.undo()).toBe(true)
    expect(Number(engine.getMetrics().generation)).toBe(0)
    expect(engine.getGrid().getCell(2, 1)).toBe(0)
    expect(engine.getGrid().getCell(1, 2)).toBe(1)

    engine.step()
    engine.reset()
    expect(Number(engine.getMetrics().generation)).toBe(0)
    expect(engine.getMetrics().status).toBe('IDLE')
    expect(engine.getGrid().getCell(1, 2)).toBe(1)

    engine.clear()
    expect(engine.getMetrics().aliveCells).toBe(0)
    engine.reset()
    expect(engine.getMetrics().aliveCells).toBe(0)
  })

  it('supports setCell, live injection, and centered loadPattern with optional rule application', (): void =>
  {
    const config = new ConfigBuilder()
      .withDimensions(7, 7)
      .withBoundaryType('bounded')
      .build()
    const engine = new SimulationEngine(config)

    engine.setCell(0, 0, 1)
    expect(engine.getGrid().getCell(0, 0)).toBe(1)
    expect(engine.getMetrics().aliveCells).toBe(1)

    const blinkerPattern: ParsedPattern = {
      width: createGridWidth(3),
      height: createGridHeight(1),
      cells: [[0, 0], [1, 0], [2, 0]],
      rule: 'B36/S23',
      metadata: {
        name: 'Blinker',
        comments: [],
      },
    }

    engine.loadPattern(blinkerPattern, { applyRule: true })
    expect(engine.getRule().notation).toBe('B36/S23')
    expect(engine.getGrid().getCell(0, 0)).toBe(0)
    expect(engine.getGrid().getCell(2, 3)).toBe(1)
    expect(engine.getGrid().getCell(3, 3)).toBe(1)
    expect(engine.getGrid().getCell(4, 3)).toBe(1)

    engine.step()
    engine.loadCoordinates([[0, 0], [100, 100]], { clear: false })
    expect(engine.getGrid().getCell(0, 0)).toBe(1)
    expect(engine.getMetrics().aliveCells).toBe(4)
  })

  it('allows hot-swapping speed, rule, and boundary strategies within configured limits', (): void =>
  {
    const config = new ConfigBuilder().withTicksPerSecond(10).build()
    const engine = new SimulationEngine(config)

    engine.setTicksPerSecond(20)
    expect(Number(engine.getMetrics().ticksPerSecond)).toBe(20)

    expect((): void =>
    {
      engine.setTicksPerSecond(SIMULATION_LIMITS.minTicksPerSecond - 0.1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      engine.setTicksPerSecond(SIMULATION_LIMITS.maxTicksPerSecond + 1)
    }).toThrow(RangeError)

    engine.setTicksPerSecond(SIMULATION_LIMITS.maxTicksPerSecond)
    expect(Number(engine.speedUp())).toBe(SIMULATION_LIMITS.maxTicksPerSecond)

    engine.setTicksPerSecond(SIMULATION_LIMITS.minTicksPerSecond)
    expect(Number(engine.speedDown())).toBe(SIMULATION_LIMITS.minTicksPerSecond)

    const highLife = new HighLifeRule()
    const bounded = new BoundedBoundary()
    const toroidal = new ToroidalBoundary()

    engine.setRule(highLife)
    engine.setBoundary(bounded)
    expect(engine.getRule()).toBe(highLife)
    expect(engine.getBoundary()).toBe(bounded)

    engine.setBoundary(toroidal)
    expect(engine.getBoundary()).toBe(toroidal)
  })
})
