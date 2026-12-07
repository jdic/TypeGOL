import type {
  InputCommandHandler,
  IInputService,
  InputCommand,
} from '@/types/global'

/**
 * Mapa por defecto de secuencias de teclado hacia comandos de simulación.
 */
export const DEFAULT_KEY_BINDINGS: Readonly<Record<string, InputCommand>> = {
  ' ': 'TOGGLE_PAUSE',
  'n': 'STEP',
  'N': 'STEP',
  '\r': 'STEP',
  '\n': 'STEP',
  'u': 'UNDO',
  'U': 'UNDO',
  'r': 'RESET',
  'R': 'RESET',
  'c': 'CLEAR',
  'C': 'CLEAR',
  '+': 'SPEED_UP',
  '=': 'SPEED_UP',
  '\u001b[A': 'SPEED_UP',
  '-': 'SPEED_DOWN',
  '_': 'SPEED_DOWN',
  '\u001b[B': 'SPEED_DOWN',
  'p': 'INJECT_PATTERN',
  'P': 'INJECT_PATTERN',
  'i': 'INJECT_PATTERN',
  'I': 'INJECT_PATTERN',
  '\t': 'NEXT_PATTERN',
  '\u001b[C': 'NEXT_PATTERN',
  'q': 'QUIT',
  'Q': 'QUIT',
  '\u0003': 'QUIT',
  '\u001b': 'QUIT',
}

/**
 * Flujo de entrada mínimo compatible con `process.stdin` y streams simulados.
 */
export interface ITerminalInput
{
  readonly isTTY?: boolean | undefined
  setRawMode?(mode: boolean): unknown
  setEncoding?(encoding: BufferEncoding): unknown
  resume(): unknown
  pause(): unknown
  on(event: 'data', listener: (chunk: string | Uint8Array) => void): unknown
  off(event: 'data', listener: (chunk: string | Uint8Array) => void): unknown
}

/**
 * Opciones de configuración para `TerminalInputService`.
 */
export interface TerminalInputOptions
{
  readonly input?: ITerminalInput
  readonly keyBindings?: Readonly<Record<string, InputCommand>>
}

const CSI_SEQUENCE_LENGTH = 3
const textDecoder = new TextDecoder()

/**
 * Traduce un fragmento binario o de texto en una lista ordenada de comandos.
 */
export const mapInputChunkToCommands = (
  chunk: string | Uint8Array,
  keyBindings: Readonly<Record<string, InputCommand>> = DEFAULT_KEY_BINDINGS,
): readonly InputCommand[] =>
{
  const raw = typeof chunk === 'string' ? chunk : textDecoder.decode(chunk)

  if (raw.length === 0)
  {
    return []
  }

  const exactCommand = keyBindings[raw]

  if (exactCommand !== undefined)
  {
    return [exactCommand]
  }

  const commands: InputCommand[] = []
  let index = 0

  while (index < raw.length)
  {
    if (
      raw[index] === '\u001b'
      && raw[index + 1] === '['
      && index + CSI_SEQUENCE_LENGTH <= raw.length
    )
    {
      const sequence = raw.slice(index, index + CSI_SEQUENCE_LENGTH)
      const sequenceCommand = keyBindings[sequence]

      if (sequenceCommand !== undefined)
      {
        commands.push(sequenceCommand)
      }

      index += CSI_SEQUENCE_LENGTH
      continue
    }

    const key = raw[index] ?? ''
    const command = keyBindings[key]

    if (command !== undefined)
    {
      commands.push(command)
    }

    index += 1
  }

  return commands
}

/**
 * Adaptador de entrada por terminal en modo raw con soporte de atajos ANSI.
 */
export class TerminalInputService implements IInputService
{
  private readonly input: ITerminalInput
  private readonly keyBindings: Readonly<Record<string, InputCommand>>

  private dataListener: ((chunk: string | Uint8Array) => void) | undefined
  private rawModeEnabled: boolean
  private active: boolean

  /**
   * Inicializa el adaptador con el flujo de entrada y tabla de atajos indicados.
   */
  public constructor(options?: TerminalInputOptions)
  {
    this.input = options?.input ?? process.stdin
    this.keyBindings = options?.keyBindings !== undefined
      ? { ...DEFAULT_KEY_BINDINGS, ...options.keyBindings }
      : DEFAULT_KEY_BINDINGS
    this.dataListener = undefined
    this.rawModeEnabled = false
    this.active = false
  }

  /**
   * Inicia la escucha de teclado activando raw mode cuando la entrada es una TTY.
   */
  public start(onCommand: InputCommandHandler): void
  {
    if (this.active)
    {
      return
    }

    this.active = true

    if (this.input.isTTY === true && this.input.setRawMode !== undefined)
    {
      this.input.setRawMode(true)
      this.rawModeEnabled = true
    }

    this.input.setEncoding?.('utf8')
    this.input.resume()

    const listener = (chunk: string | Uint8Array): void =>
    {
      for (const command of mapInputChunkToCommands(chunk, this.keyBindings))
      {
        onCommand(command)
      }
    }

    this.dataListener = listener
    this.input.on('data', listener)
  }

  /**
   * Detiene la escucha de teclado y restaura el modo original de la terminal.
   */
  public stop(): void
  {
    if (!this.active)
    {
      return
    }

    this.active = false

    if (this.dataListener !== undefined)
    {
      this.input.off('data', this.dataListener)
      this.dataListener = undefined
    }

    if (this.rawModeEnabled && this.input.setRawMode !== undefined)
    {
      this.input.setRawMode(false)
      this.rawModeEnabled = false
    }

    this.input.pause()
  }
}
