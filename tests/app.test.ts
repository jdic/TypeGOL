import {
  type ITerminalOutput,
  TerminalRenderService,
} from '@/adapters/TerminalRenderService'
import type {
  InputCommandHandler,
  IInputService,
  InputCommand,
} from '@/types/global'
import {
  createAppController,
  formatHelpText,
  parseCliArgs,
} from '../app'
import { PatternRegistry } from '@/patterns/PatternRegistry'
import { describe, expect, it } from 'bun:test'

/**
 * Salida simulada de terminal para probar el controlador completo sin TTY.
 */
class MockCliOutput implements ITerminalOutput
{
  public readonly chunks: string[] = []

  /**
   * Registra cada escritura emitida por el renderizador.
   */
  public write(chunk: string): boolean
  {
    this.chunks.push(chunk)

    return true
  }
}

/**
 * Adaptador de entrada simulado que permite despachar comandos en pruebas.
 */
class MockCliInput implements IInputService
{
  public startCalls = 0
  public stopCalls = 0
  private handler: InputCommandHandler | undefined

  /**
   * Registra el manejador de comandos al iniciar.
   */
  public start(onCommand: InputCommandHandler): void
  {
    this.startCalls += 1
    this.handler = onCommand
  }

  /**
   * Limpia el manejador al detener.
   */
  public stop(): void
  {
    this.stopCalls += 1
    this.handler = undefined
  }

  /**
   * Simula un comando de usuario hacia el controlador.
   */
  public trigger(command: InputCommand): void
  {
    this.handler?.(command)
  }
}

describe('CLI argument parsing and help text', (): void =>
{
  it('returns default options when argv is empty', (): void =>
  {
    const options = parseCliArgs([])

    expect(options).toEqual({
      width: 60,
      height: 30,
      ticksPerSecond: 10,
      boundary: 'toroidal',
      patternId: 'gosper-glider-gun',
      renderMode: 'half-block',
      startPaused: false,
      useColors: true,
      showHelp: false,
    })
  })

  it('parses short, long, and inline flags cleanly', (): void =>
  {
    const options = parseCliArgs([
      '-w',
      '80',
      '--height=40',
      '-t',
      '25',
      '--rule',
      'B36/S23',
      '-b',
      'bounded',
      '--pattern=replicator',
      '-m',
      'cell',
      '--paused',
      '--no-color',
      '-h',
    ])

    expect(options).toEqual({
      width: 80,
      height: 40,
      ticksPerSecond: 25,
      rule: 'B36/S23',
      boundary: 'bounded',
      patternId: 'replicator',
      renderMode: 'cell',
      startPaused: true,
      useColors: false,
      showHelp: true,
    })
  })

  it('rejects unknown options, missing values, and invalid enum values', (): void =>
  {
    expect((): void =>
    {
      parseCliArgs(['--unknown'])
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseCliArgs(['--width'])
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseCliArgs(['--height='])
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseCliArgs(['--boundary', 'infinite'])
    }).toThrow(RangeError)
    expect((): void =>
    {
      parseCliArgs(['--mode', 'ascii'])
    }).toThrow(RangeError)
  })

  it('formats help text listing available patterns and controls', (): void =>
  {
    const registry = new PatternRegistry()
    const help = formatHelpText(registry.listIds())

    expect(help).toContain('Usage: bun run app.ts')
    expect(help).toContain('gosper-glider-gun')
    expect(help).toContain('Space      Play / Pause')
  })
})

describe('createAppController composition root', (): void =>
{
  it('loads pattern rule automatically, runs lifecycle, and handles all user commands', (): void =>
  {
    const output = new MockCliOutput()
    const input = new MockCliInput()
    let quitCalled = 0

    const options = parseCliArgs([
      '-w',
      '20',
      '-H',
      '20',
      '-b',
      'bounded',
      '-p',
      'replicator',
      '--no-color',
    ])

    const controller = createAppController(options, {
      renderService: new TerminalRenderService({
        output,
        useColors: false,
        useAlternateScreen: false,
      }),
      inputService: input,
      onQuit: (): void =>
      {
        quitCalled += 1
      },
    })

    expect(controller.engine.getRule().notation).toBe('B36/S23')
    expect(controller.engine.getMetrics().aliveCells).toBe(12)
    expect(controller.getActivePatternId()).toBe('replicator')

    controller.start()
    controller.start()
    expect(input.startCalls).toBe(1)
    expect(controller.engine.getMetrics().status).toBe('RUNNING')

    input.trigger('TOGGLE_PAUSE')
    expect(controller.engine.getMetrics().status).toBe('PAUSED')

    input.trigger('STEP')
    expect(Number(controller.engine.getMetrics().generation)).toBe(1)

    input.trigger('UNDO')
    expect(Number(controller.engine.getMetrics().generation)).toBe(0)

    const initialTps = Number(controller.engine.getMetrics().ticksPerSecond)
    input.trigger('SPEED_UP')
    expect(Number(controller.engine.getMetrics().ticksPerSecond)).toBeGreaterThan(initialTps)

    input.trigger('SPEED_DOWN')
    expect(Number(controller.engine.getMetrics().ticksPerSecond)).toBe(initialTps)

    input.trigger('NEXT_PATTERN')
    expect(controller.getActivePatternId()).not.toBe('replicator')

    input.trigger('CLEAR')
    expect(controller.engine.getMetrics().aliveCells).toBe(0)

    input.trigger('INJECT_PATTERN')
    expect(controller.engine.getMetrics().aliveCells).toBeGreaterThan(0)

    input.trigger('STEP')
    input.trigger('RESET')
    expect(Number(controller.engine.getMetrics().generation)).toBe(0)

    input.trigger('QUIT')
    controller.stop()
    expect(input.stopCalls).toBe(1)
    expect(quitCalled).toBe(1)
  })

  it('respects --rule override and --paused startup flag', (): void =>
  {
    const output = new MockCliOutput()
    const input = new MockCliInput()
    const options = parseCliArgs([
      '-w',
      '16',
      '-H',
      '16',
      '-p',
      'replicator',
      '-r',
      'B3/S23',
      '--paused',
    ])

    const controller = createAppController(options, {
      renderService: new TerminalRenderService({
        output,
        useAlternateScreen: false,
      }),
      inputService: input,
    })

    expect(controller.engine.getRule().notation).toBe('B3/S23')
    controller.start()
    expect(controller.engine.getMetrics().status).toBe('IDLE')
    controller.stop()
  })
})
