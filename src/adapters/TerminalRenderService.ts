import type {
  SimulationMetrics,
  SimulationStatus,
  IRenderService,
  IReadonlyGrid,
} from '@/types/global'

/**
 * Secuencias de escape ANSI utilizadas para renderizado sin parpadeo en terminal.
 */
export const ANSI_SEQUENCES = {
  enterAltScreen: '\u001b[?1049h',
  exitAltScreen: '\u001b[?1049l',
  hideCursor: '\u001b[?25l',
  showCursor: '\u001b[?25h',
  clearScreen: '\u001b[2J',
  clearToEnd: '\u001b[J',
  cursorHome: '\u001b[H',
  clearLine: '\u001b[K',
  resetStyle: '\u001b[0m',
  bold: '\u001b[1m',
  dim: '\u001b[2m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  cyan: '\u001b[36m',
} as const

/**
 * Flujo de salida mínimo requerido por el renderizador de terminal.
 */
export interface ITerminalOutput
{
  write(chunk: string): unknown
}

/**
 * Modo de representación de celdas en terminal.
 */
export type TerminalRenderMode = 'half-block' | 'cell'

/**
 * Contexto opcional mostrado en la barra de estado del renderizador.
 */
export interface TerminalHudContext
{
  readonly ruleNotation?: string
  readonly boundaryType?: string
  readonly activePatternName?: string
}

/**
 * Opciones de configuración para `TerminalRenderService`.
 */
export interface TerminalRenderOptions
{
  readonly output?: ITerminalOutput
  readonly mode?: TerminalRenderMode
  readonly useAlternateScreen?: boolean
  readonly useColors?: boolean
  readonly aliveSymbol?: string
  readonly deadSymbol?: string
  readonly showControls?: boolean
}

const DEFAULT_ALIVE_SYMBOL = '██'
const DEFAULT_DEAD_SYMBOL = '  '
const CONTROLS_HINT = 'Space: Play/Pause | n: Step | u: Undo | +/-: Speed | p: Inject | Tab: Pattern | r: Reset | c: Clear | q: Quit'

/**
 * Selecciona el color ANSI correspondiente al estado actual de la simulación.
 */
const getStatusColor = (status: SimulationStatus): string =>
{
  switch (status)
  {
    case 'RUNNING':
      return ANSI_SEQUENCES.green
    case 'PAUSED':
      return ANSI_SEQUENCES.yellow
    case 'STABILIZED':
      return ANSI_SEQUENCES.cyan
    case 'EXTINCT':
      return ANSI_SEQUENCES.red
    case 'IDLE':
      return ANSI_SEQUENCES.dim
  }
}

/**
 * Mueve el cursor a la fila 1-indexada y columna 1 en la terminal.
 */
const moveCursorToRow = (row: number): string => `\u001b[${String(row)};1H`

/**
 * Renderizador de terminal con doble buffer de salida ANSI para reducir parpadeo.
 */
export class TerminalRenderService implements IRenderService
{
  private readonly output: ITerminalOutput
  private readonly mode: TerminalRenderMode
  private readonly useAlternateScreen: boolean
  private readonly useColors: boolean
  private readonly aliveSymbol: string
  private readonly deadSymbol: string
  private readonly showControls: boolean

  private context: TerminalHudContext
  private previousLines: readonly string[]
  private initialized: boolean

  /**
   * Configura las opciones de presentación y el flujo de salida de terminal.
   */
  public constructor(options?: TerminalRenderOptions)
  {
    this.output = options?.output ?? process.stdout
    this.mode = options?.mode ?? 'half-block'
    this.useAlternateScreen = options?.useAlternateScreen ?? true
    this.useColors = options?.useColors ?? true
    this.aliveSymbol = options?.aliveSymbol ?? DEFAULT_ALIVE_SYMBOL
    this.deadSymbol = options?.deadSymbol ?? DEFAULT_DEAD_SYMBOL
    this.showControls = options?.showControls ?? true
    this.context = {}
    this.previousLines = []
    this.initialized = false
  }

  /**
   * Prepara la terminal ocultando el cursor y activando la pantalla alterna si aplica.
   */
  public init(): void
  {
    if (this.initialized)
    {
      return
    }

    this.previousLines = []
    this.initialized = true

    const prefix = this.useAlternateScreen ? ANSI_SEQUENCES.enterAltScreen : ''
    this.output.write(
      `${prefix}${ANSI_SEQUENCES.hideCursor}${ANSI_SEQUENCES.clearScreen}${ANSI_SEQUENCES.cursorHome}`,
    )
  }

  /**
   * Actualiza los metadatos de regla, topología y patrón mostrados en el HUD.
   */
  public setContext(context: TerminalHudContext): void
  {
    this.context = context
  }

  /**
   * Renderiza el tablero y métricas aplicando actualización diferencial línea por línea.
   */
  public render(grid: IReadonlyGrid, metrics: SimulationMetrics): void
  {
    const nextLines = this.buildFrameLines(grid, metrics)

    if (this.previousLines.length !== nextLines.length)
    {
      const fullFrame = nextLines
        .map((line) => `${line}${ANSI_SEQUENCES.clearLine}`)
        .join('\n')

      this.output.write(
        `${ANSI_SEQUENCES.cursorHome}${fullFrame}${ANSI_SEQUENCES.clearToEnd}`,
      )
      this.previousLines = nextLines

      return
    }

    const diffChunks: string[] = []

    for (let i = 0; i < nextLines.length; i += 1)
    {
      const line = nextLines[i] ?? ''

      if (line !== this.previousLines[i])
      {
        diffChunks.push(`${moveCursorToRow(i + 1)}${line}${ANSI_SEQUENCES.clearLine}`)
      }
    }

    if (diffChunks.length > 0)
    {
      this.output.write(diffChunks.join(''))
    }

    this.previousLines = nextLines
  }

  /**
   * Restaura el cursor, estilos y pantalla principal de la terminal.
   */
  public dispose(): void
  {
    if (!this.initialized)
    {
      return
    }

    this.initialized = false
    this.previousLines = []

    const suffix = this.useAlternateScreen ? ANSI_SEQUENCES.exitAltScreen : ''
    this.output.write(`${ANSI_SEQUENCES.resetStyle}${ANSI_SEQUENCES.showCursor}${suffix}`)
  }

  private buildFrameLines(grid: IReadonlyGrid, metrics: SimulationMetrics): readonly string[]
  {
    const lines: string[] = [this.formatHudLine(metrics)]
    const innerWidth = this.mode === 'half-block'
      ? grid.width
      : grid.width * this.aliveSymbol.length
    const horizontalBorder = '─'.repeat(innerWidth)

    lines.push(`┌${horizontalBorder}┐`)

    if (this.mode === 'half-block')
    {
      this.appendHalfBlockRows(grid, lines)
    }
    else
    {
      this.appendCellRows(grid, lines)
    }

    lines.push(`└${horizontalBorder}┘`)

    if (this.showControls)
    {
      const controlsLine = this.useColors
        ? `${ANSI_SEQUENCES.dim}${CONTROLS_HINT}${ANSI_SEQUENCES.resetStyle}`
        : CONTROLS_HINT
      lines.push(controlsLine)
    }

    return lines
  }

  private appendHalfBlockRows(grid: IReadonlyGrid, lines: string[]): void
  {
    const buffer = grid.getRawBuffer()
    const width = grid.width
    const height = grid.height

    for (let y = 0; y < height; y += 2)
    {
      const topRowOffset = y * width
      const hasBottomRow = y + 1 < height
      const bottomRowOffset = (y + 1) * width
      let rowContent = ''

      for (let x = 0; x < width; x += 1)
      {
        const topAlive = (buffer[topRowOffset + x] ?? 0) === 1
        const bottomAlive = hasBottomRow && (buffer[bottomRowOffset + x] ?? 0) === 1

        if (topAlive && bottomAlive)
        {
          rowContent += '█'
        }
        else if (topAlive)
        {
          rowContent += '▀'
        }
        else if (bottomAlive)
        {
          rowContent += '▄'
        }
        else
        {
          rowContent += ' '
        }
      }

      lines.push(`│${this.colorizeBoardRow(rowContent)}│`)
    }
  }

  private appendCellRows(grid: IReadonlyGrid, lines: string[]): void
  {
    const buffer = grid.getRawBuffer()
    const width = grid.width
    const height = grid.height

    for (let y = 0; y < height; y += 1)
    {
      const rowOffset = y * width
      let rowContent = ''

      for (let x = 0; x < width; x += 1)
      {
        rowContent += (buffer[rowOffset + x] ?? 0) === 1 ? this.aliveSymbol : this.deadSymbol
      }

      lines.push(`│${this.colorizeBoardRow(rowContent)}│`)
    }
  }

  private colorizeBoardRow(rowContent: string): string
  {
    if (!this.useColors)
    {
      return rowContent
    }

    return `${ANSI_SEQUENCES.green}${rowContent}${ANSI_SEQUENCES.resetStyle}`
  }

  private formatHudLine(metrics: SimulationMetrics): string
  {
    const rawStatus = metrics.status === 'STABILIZED' && metrics.cyclePeriod !== undefined
      ? `STABILIZED (period ${String(metrics.cyclePeriod)})`
      : metrics.status
    const statusText = this.useColors
      ? `${ANSI_SEQUENCES.bold}${getStatusColor(metrics.status)}${rawStatus}${ANSI_SEQUENCES.resetStyle}`
      : rawStatus

    const parts = [
      statusText,
      `Gen: ${String(metrics.generation)}`,
      `Alive: ${String(metrics.aliveCells)}`,
      `TPS: ${String(metrics.ticksPerSecond)}`,
    ]

    if (this.context.ruleNotation !== undefined)
    {
      parts.push(`Rule: ${this.context.ruleNotation}`)
    }

    if (this.context.boundaryType !== undefined)
    {
      parts.push(`Boundary: ${this.context.boundaryType}`)
    }

    if (this.context.activePatternName !== undefined)
    {
      parts.push(`Pattern: ${this.context.activePatternName}`)
    }

    return parts.join(' | ')
  }
}
