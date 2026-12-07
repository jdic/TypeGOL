import {
  type SimulationMetrics,
  createGenerationCount,
  createTicksPerSecond,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import {
  type TerminalRenderMode,
  TerminalRenderService,
  type ITerminalOutput,
  ANSI_SEQUENCES,
} from '@/adapters/TerminalRenderService'
import { describe, expect, it } from 'bun:test'
import { Grid } from '@/core/Grid'

/**
 * Salida simulada que registra cada chunk escrito por el renderizador.
 */
class MockTerminalOutput implements ITerminalOutput
{
  public readonly chunks: string[] = []

  /**
   * Almacena la escritura emitida.
   */
  public write(chunk: string): boolean
  {
    this.chunks.push(chunk)

    return true
  }
}

describe('TerminalRenderService', (): void =>
{
  it('handles init and dispose idempotently with and without alternate screen', (): void =>
  {
    const altOutput = new MockTerminalOutput()
    const altRenderer = new TerminalRenderService({ output: altOutput })

    altRenderer.dispose()
    expect(altOutput.chunks.length).toBe(0)

    altRenderer.init()
    altRenderer.init()
    expect(altOutput.chunks.length).toBe(1)
    expect(altOutput.chunks[0]).toContain(ANSI_SEQUENCES.enterAltScreen)
    expect(altOutput.chunks[0]).toContain(ANSI_SEQUENCES.hideCursor)

    altRenderer.dispose()
    altRenderer.dispose()
    expect(altOutput.chunks.length).toBe(2)
    expect(altOutput.chunks[1]).toContain(ANSI_SEQUENCES.showCursor)
    expect(altOutput.chunks[1]).toContain(ANSI_SEQUENCES.exitAltScreen)

    const inlineOutput = new MockTerminalOutput()
    const inlineRenderer = new TerminalRenderService({
      output: inlineOutput,
      useAlternateScreen: false,
    })
    inlineRenderer.init()
    inlineRenderer.dispose()
    expect(inlineOutput.chunks[0]).not.toContain(ANSI_SEQUENCES.enterAltScreen)
    expect(inlineOutput.chunks[1]).not.toContain(ANSI_SEQUENCES.exitAltScreen)
  })

  it('renders all half-block combinations including odd grid height', (): void =>
  {
    const output = new MockTerminalOutput()
    const renderer = new TerminalRenderService({
      output,
      mode: 'half-block',
      useColors: false,
      showControls: false,
    })
    const grid = new Grid(createGridWidth(4), createGridHeight(3))

    grid.setCell(0, 0, 1)
    grid.setCell(0, 1, 1)
    grid.setCell(1, 0, 1)
    grid.setCell(2, 1, 1)
    grid.setCell(1, 2, 1)

    const metrics: SimulationMetrics = {
      status: 'RUNNING',
      generation: createGenerationCount(5),
      aliveCells: grid.countAliveCells(),
      ticksPerSecond: createTicksPerSecond(15),
    }

    renderer.render(grid, metrics)

    const frame = output.chunks[0] ?? ''
    expect(frame).toContain('RUNNING | Gen: 5 | Alive: 5 | TPS: 15')
    expect(frame).toContain('┌────┐')
    expect(frame).toContain('│█▀▄ │')
    expect(frame).toContain('│ ▀  │')
    expect(frame).toContain('└────┘')
  })

  it('renders cell mode with custom symbols, colors, HUD context, and all status variants', (): void =>
  {
    const output = new MockTerminalOutput()
    const mode: TerminalRenderMode = 'cell'
    const renderer = new TerminalRenderService({
      output,
      mode,
      useColors: true,
      aliveSymbol: '#',
      deadSymbol: '.',
      showControls: true,
    })
    renderer.setContext({
      ruleNotation: 'B36/S23',
      boundaryType: 'bounded',
      activePatternName: 'Replicator',
    })

    const grid = new Grid(createGridWidth(2), createGridHeight(2))
    grid.setCell(0, 0, 1)
    grid.setCell(1, 1, 1)

    renderer.render(grid, {
      status: 'STABILIZED',
      generation: createGenerationCount(10),
      aliveCells: 2,
      ticksPerSecond: createTicksPerSecond(12),
      cyclePeriod: 3,
    })

    const first = output.chunks[0] ?? ''
    expect(first).toContain('STABILIZED (period 3)')
    expect(first).toContain('Rule: B36/S23')
    expect(first).toContain('Boundary: bounded')
    expect(first).toContain('Pattern: Replicator')
    expect(first).toContain(`${ANSI_SEQUENCES.green}#.${ANSI_SEQUENCES.resetStyle}`)
    expect(first).toContain(`${ANSI_SEQUENCES.green}.#${ANSI_SEQUENCES.resetStyle}`)
    expect(first).toContain('Space: Play/Pause')

    renderer.render(grid, {
      status: 'PAUSED',
      generation: createGenerationCount(10),
      aliveCells: 2,
      ticksPerSecond: createTicksPerSecond(12),
    })
    expect(output.chunks[1]).toContain(ANSI_SEQUENCES.yellow)

    renderer.render(grid, {
      status: 'EXTINCT',
      generation: createGenerationCount(11),
      aliveCells: 0,
      ticksPerSecond: createTicksPerSecond(12),
    })
    expect(output.chunks[2]).toContain(ANSI_SEQUENCES.red)

    renderer.render(grid, {
      status: 'IDLE',
      generation: createGenerationCount(0),
      aliveCells: 0,
      ticksPerSecond: createTicksPerSecond(10),
    })
    expect(output.chunks[3]).toContain(ANSI_SEQUENCES.dim)
  })

  it('writes only changed lines on subsequent renders and redraws fully on resize', (): void =>
  {
    const output = new MockTerminalOutput()
    const renderer = new TerminalRenderService({
      output,
      mode: 'half-block',
      useColors: false,
      showControls: false,
    })
    const grid = new Grid(createGridWidth(4), createGridHeight(4))
    const metrics: SimulationMetrics = {
      status: 'PAUSED',
      generation: createGenerationCount(1),
      aliveCells: 1,
      ticksPerSecond: createTicksPerSecond(10),
    }

    grid.setCell(0, 0, 1)
    renderer.render(grid, metrics)
    expect(output.chunks.length).toBe(1)

    // Render idéntico no debe emitir escritura en el flujo de salida
    renderer.render(grid, metrics)
    expect(output.chunks.length).toBe(1)

    // Cambiar una celda de la segunda banda de filas (y=2) debe actualizar solo su línea
    grid.setCell(1, 2, 1)
    renderer.render(grid, metrics)
    expect(output.chunks.length).toBe(2)

    const diff = output.chunks[1] ?? ''
    expect(diff).toContain('\u001b[4;1H│ ▀  │')
    expect(diff).not.toContain('┌────┐')
    expect(diff).not.toContain('└────┘')

    // Un tablero de otra altura fuerza redibujado completo
    const tallerGrid = new Grid(createGridWidth(4), createGridHeight(6))
    renderer.render(tallerGrid, metrics)
    expect(output.chunks.length).toBe(3)
    expect(output.chunks[2]).toContain(ANSI_SEQUENCES.cursorHome)
  })
})
