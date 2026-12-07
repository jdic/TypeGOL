import {
  mapInputChunkToCommands,
  TerminalInputService,
  type ITerminalInput,
} from '@/adapters/TerminalInputService'
import type { InputCommand } from '@/types/global'
import { describe, expect, it } from 'bun:test'

/**
 * Flujo de entrada simulado para probar eventos y estado TTY sin terminal real.
 */
class MockTerminalInput implements ITerminalInput
{
  public readonly isTTY: boolean
  public readonly rawModeHistory: boolean[] = []
  public encodings: BufferEncoding[] = []
  public resumeCalls = 0
  public pauseCalls = 0

  private readonly listeners = new Set<(chunk: string | Uint8Array) => void>()

  /**
   * Inicializa el mock indicando si simula una TTY interactiva.
   */
  public constructor(isTTY = true)
  {
    this.isTTY = isTTY
  }

  /**
   * Registra los cambios de modo raw solicitados por el adaptador.
   */
  public setRawMode(mode: boolean): void
  {
    this.rawModeHistory.push(mode)
  }

  /**
   * Registra la codificación solicitada por el adaptador.
   */
  public setEncoding(encoding: BufferEncoding): void
  {
    this.encodings.push(encoding)
  }

  /**
   * Registra la reanudación del stream.
   */
  public resume(): void
  {
    this.resumeCalls += 1
  }

  /**
   * Registra la pausa del stream.
   */
  public pause(): void
  {
    this.pauseCalls += 1
  }

  /**
   * Suscribe un listener al evento `'data'`.
   */
  public on(_event: 'data', listener: (chunk: string | Uint8Array) => void): void
  {
    this.listeners.add(listener)
  }

  /**
   * Desuscribe un listener del evento `'data'`.
   */
  public off(_event: 'data', listener: (chunk: string | Uint8Array) => void): void
  {
    this.listeners.delete(listener)
  }

  /**
   * Emite un chunk hacia todos los listeners suscritos.
   */
  public emitData(chunk: string | Uint8Array): void
  {
    for (const listener of this.listeners)
    {
      listener(chunk)
    }
  }
}

describe('mapInputChunkToCommands', (): void =>
{
  it('maps default keys, ANSI sequences, and ignores unknown or empty inputs', (): void =>
  {
    expect(mapInputChunkToCommands('')).toEqual([])
    expect(mapInputChunkToCommands(' ')).toEqual(['TOGGLE_PAUSE'])
    expect(mapInputChunkToCommands('n')).toEqual(['STEP'])
    expect(mapInputChunkToCommands('u')).toEqual(['UNDO'])
    expect(mapInputChunkToCommands('r')).toEqual(['RESET'])
    expect(mapInputChunkToCommands('c')).toEqual(['CLEAR'])
    expect(mapInputChunkToCommands('\u001b[A')).toEqual(['SPEED_UP'])
    expect(mapInputChunkToCommands('\u001b[B')).toEqual(['SPEED_DOWN'])
    expect(mapInputChunkToCommands('p')).toEqual(['INJECT_PATTERN'])
    expect(mapInputChunkToCommands('\t')).toEqual(['NEXT_PATTERN'])
    expect(mapInputChunkToCommands('\u001b[C')).toEqual(['NEXT_PATTERN'])
    expect(mapInputChunkToCommands('q')).toEqual(['QUIT'])
    expect(mapInputChunkToCommands('\u0003')).toEqual(['QUIT'])
    expect(mapInputChunkToCommands('\u001b')).toEqual(['QUIT'])
    expect(mapInputChunkToCommands('z')).toEqual([])
  })

  it('decodes Uint8Array chunks and splits concatenated inputs including CSI sequences', (): void =>
  {
    const encoded = new TextEncoder().encode('nn\u001b[A\u001b[Dx-')

    expect(mapInputChunkToCommands(encoded)).toEqual([
      'STEP',
      'STEP',
      'SPEED_UP',
      'SPEED_DOWN',
    ])
  })
})

describe('TerminalInputService', (): void =>
{
  it('manages TTY rawMode lifecycle idempotently and delivers commands until stopped', (): void =>
  {
    const mockInput = new MockTerminalInput(true)
    const service = new TerminalInputService({ input: mockInput })
    const received: InputCommand[] = []

    service.stop()
    expect(mockInput.pauseCalls).toBe(0)

    service.start((command): void =>
    {
      received.push(command)
    })
    service.start((command): void =>
    {
      received.push(command)
    })

    expect(mockInput.rawModeHistory).toEqual([true])
    expect(mockInput.encodings).toEqual(['utf8'])
    expect(mockInput.resumeCalls).toBe(1)

    mockInput.emitData(' ')
    mockInput.emitData(new TextEncoder().encode('nu'))
    expect(received).toEqual(['TOGGLE_PAUSE', 'STEP', 'UNDO'])

    service.stop()
    service.stop()
    expect(mockInput.rawModeHistory).toEqual([true, false])
    expect(mockInput.pauseCalls).toBe(1)

    mockInput.emitData('q')
    expect(received).toEqual(['TOGGLE_PAUSE', 'STEP', 'UNDO'])
  })

  it('skips rawMode on non-TTY streams and supports custom keyBindings overrides', (): void =>
  {
    const mockInput = new MockTerminalInput(false)
    const service = new TerminalInputService({
      input: mockInput,
      keyBindings: {
        'k': 'STEP',
        'q': 'RESET',
      },
    })
    const received: InputCommand[] = []

    service.start((command): void =>
    {
      received.push(command)
    })

    expect(mockInput.rawModeHistory).toEqual([])
    mockInput.emitData('kq ')
    expect(received).toEqual(['STEP', 'RESET', 'TOGGLE_PAUSE'])

    service.stop()
    expect(mockInput.rawModeHistory).toEqual([])
    expect(mockInput.pauseCalls).toBe(1)
  })
})
