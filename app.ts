import {
  type TerminalRenderMode,
  TerminalRenderService,
} from '@/adapters/TerminalRenderService'
import type {
  BoundaryType,
  IInputService,
  InputCommand,
} from '@/types/global'
import { TerminalInputService } from '@/adapters/TerminalInputService'
import { PatternRegistry } from '@/patterns/PatternRegistry'
import { SimulationEngine } from '@/core/SimulationEngine'
import { DEFAULT_CONFIG_VALUES } from '@/config/defaults'
import { ConfigBuilder } from '@/config/ConfigBuilder'

const DEFAULT_PATTERN_ID = 'gosper-glider-gun'
const FRAME_INTERVAL_MS = 16

/**
 * Opciones parseadas desde la línea de comandos.
 */
export interface CliOptions
{
  readonly width: number
  readonly height: number
  readonly ticksPerSecond: number
  readonly boundary: BoundaryType
  readonly patternId: string
  readonly renderMode: TerminalRenderMode
  readonly startPaused: boolean
  readonly useColors: boolean
  readonly showHelp: boolean
  readonly rule?: string
}

/**
 * Dependencias inyectables del controlador principal de la aplicación CLI.
 */
export interface AppControllerDependencies
{
  readonly registry?: PatternRegistry
  readonly renderService?: TerminalRenderService
  readonly inputService?: IInputService
  readonly onQuit?: () => void
}

/**
 * Controlador ejecutable que coordina entradas, motor de simulación y renderizador.
 */
export interface AppController
{
  readonly engine: SimulationEngine
  start(): void
  stop(): void
  handleCommand(command: InputCommand): void
  getActivePatternId(): string
}

/**
 * Extrae el valor de una bandera CLI aceptando formato `--flag=value` o `--flag value`.
 */
const consumeFlagValue = (
  argv: readonly string[],
  currentIndex: number,
  flag: string,
  inlineValue: string | undefined,
): { readonly value: string, readonly nextIndex: number } =>
{
  if (inlineValue !== undefined)
  {
    if (inlineValue.length === 0)
    {
      throw new SyntaxError(`Missing value for flag "${flag}"`)
    }

    return { value: inlineValue, nextIndex: currentIndex }
  }

  const nextValue = argv[currentIndex + 1]

  if (nextValue === undefined || nextValue.length === 0)
  {
    throw new SyntaxError(`Missing value for flag "${flag}"`)
  }

  return { value: nextValue, nextIndex: currentIndex + 1 }
}

/**
 * Analiza los argumentos CLI y construye las opciones tipadas de arranque.
 */
export const parseCliArgs = (argv: readonly string[]): CliOptions =>
{
  let width: number = DEFAULT_CONFIG_VALUES.width
  let height: number = DEFAULT_CONFIG_VALUES.height
  let ticksPerSecond: number = DEFAULT_CONFIG_VALUES.ticksPerSecond
  let boundary: BoundaryType = DEFAULT_CONFIG_VALUES.boundaryType
  let patternId: string = DEFAULT_PATTERN_ID
  let renderMode: TerminalRenderMode = 'half-block'
  let startPaused = false
  let useColors = true
  let showHelp = false
  let rule: string | undefined

  for (let i = 0; i < argv.length; i += 1)
  {
    const token = argv[i] ?? ''
    const equalsIndex = token.indexOf('=')
    const flag = equalsIndex >= 0 ? token.slice(0, equalsIndex) : token
    const inlineValue = equalsIndex >= 0 ? token.slice(equalsIndex + 1) : undefined

    if (flag === '--help' || flag === '-h')
    {
      showHelp = true
      continue
    }

    if (flag === '--paused')
    {
      startPaused = true
      continue
    }

    if (flag === '--no-color')
    {
      useColors = false
      continue
    }

    if (flag === '--width' || flag === '-w')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)
      width = Number(consumed.value)
      i = consumed.nextIndex
      continue
    }

    if (flag === '--height' || flag === '-H')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)
      height = Number(consumed.value)
      i = consumed.nextIndex
      continue
    }

    if (flag === '--tps' || flag === '-t')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)
      ticksPerSecond = Number(consumed.value)
      i = consumed.nextIndex
      continue
    }

    if (flag === '--rule' || flag === '-r')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)
      rule = consumed.value
      i = consumed.nextIndex
      continue
    }

    if (flag === '--boundary' || flag === '-b')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)

      if (consumed.value !== 'toroidal' && consumed.value !== 'bounded')
      {
        throw new RangeError(
          `Invalid boundary "${consumed.value}". Expected "toroidal" or "bounded"`,
        )
      }

      boundary = consumed.value
      i = consumed.nextIndex
      continue
    }

    if (flag === '--pattern' || flag === '-p')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)
      patternId = consumed.value
      i = consumed.nextIndex
      continue
    }

    if (flag === '--mode' || flag === '-m')
    {
      const consumed = consumeFlagValue(argv, i, flag, inlineValue)

      if (consumed.value !== 'half-block' && consumed.value !== 'cell')
      {
        throw new RangeError(
          `Invalid render mode "${consumed.value}". Expected "half-block" or "cell"`,
        )
      }

      renderMode = consumed.value
      i = consumed.nextIndex
      continue
    }

    throw new SyntaxError(`Unknown CLI option "${token}"`)
  }

  return {
    width,
    height,
    ticksPerSecond,
    boundary,
    patternId,
    renderMode,
    startPaused,
    useColors,
    showHelp,
    ...(rule !== undefined ? { rule } : {}),
  }
}

/**
 * Construye el texto de ayuda CLI con las opciones, patrones disponibles y controles.
 */
export const formatHelpText = (patternIds: readonly string[]): string =>
  [
    'Usage: bun run app.ts [options]',
    '',
    'Options:',
    `  -w, --width <n>       Grid width (default: ${String(DEFAULT_CONFIG_VALUES.width)})`,
    `  -H, --height <n>      Grid height (default: ${String(DEFAULT_CONFIG_VALUES.height)})`,
    `  -t, --tps <n>         Target ticks per second (default: ${String(DEFAULT_CONFIG_VALUES.ticksPerSecond)})`,
    '  -r, --rule <B/S>      Custom rule notation, e.g. B3/S23 or B36/S23',
    `  -b, --boundary <type> Boundary topology: toroidal | bounded (default: ${DEFAULT_CONFIG_VALUES.boundaryType})`,
    `  -p, --pattern <id>    Initial pattern id (default: ${DEFAULT_PATTERN_ID})`,
    '  -m, --mode <mode>     Render mode: half-block | cell (default: half-block)',
    '      --paused          Start simulation in PAUSED state',
    '      --no-color        Disable ANSI colors',
    '  -h, --help            Show this help message',
    '',
    `Available patterns: ${patternIds.join(', ')}`,
    '',
    'Controls:',
    '  Space      Play / Pause',
    '  n / Enter  Single step',
    '  u          Undo previous generation',
    '  + / -      Increase / Decrease speed',
    '  p / i      Inject active pattern without clearing',
    '  Tab / ->   Cycle active pattern for injection',
    '  r          Reset to initial state',
    '  c          Clear grid',
    '  q / Esc    Quit',
  ].join('\n')

/**
 * Ensambla el motor, catálogo de patrones y adaptadores de terminal en un controlador.
 */
export const createAppController = (
  options: CliOptions,
  dependencies?: AppControllerDependencies,
): AppController =>
{
  const registry = dependencies?.registry ?? new PatternRegistry()
  const renderService = dependencies?.renderService ?? new TerminalRenderService({
    mode: options.renderMode,
    useColors: options.useColors,
  })
  const inputService = dependencies?.inputService ?? new TerminalInputService()

  const builder = new ConfigBuilder()
    .withDimensions(options.width, options.height)
    .withTicksPerSecond(options.ticksPerSecond)
    .withBoundaryType(options.boundary)

  if (options.rule !== undefined)
  {
    builder.withRuleNotation(options.rule)
  }

  const engine = new SimulationEngine(builder.build(), { renderService })
  const patternIds = registry.listIds()
  const initialPattern = registry.getOrThrow(options.patternId)
  const normalizedInitialId = options.patternId.trim().toLowerCase()

  let activePatternIndex = Math.max(0, patternIds.indexOf(normalizedInitialId))
  let activePatternId = patternIds[activePatternIndex] ?? normalizedInitialId

  const syncHudContext = (): void =>
  {
    const pattern = registry.get(activePatternId)

    renderService.setContext({
      ruleNotation: engine.getRule().notation,
      boundaryType: engine.getBoundary().type,
      activePatternName: pattern?.metadata.name ?? activePatternId,
    })
  }

  engine.loadPattern(initialPattern, {
    applyRule: options.rule === undefined,
  })
  syncHudContext()

  let loopTimer: ReturnType<typeof setInterval> | undefined
  let running = false

  const stop = (): void =>
  {
    if (!running)
    {
      return
    }

    running = false

    if (loopTimer !== undefined)
    {
      clearInterval(loopTimer)
      loopTimer = undefined
    }

    inputService.stop()
    engine.dispose()
    dependencies?.onQuit?.()
  }

  const handleCommand = (command: InputCommand): void =>
  {
    switch (command)
    {
      case 'TOGGLE_PAUSE':
        engine.togglePause()
        engine.render()
        return
      case 'STEP':
        engine.pause()
        engine.step()
        return
      case 'UNDO':
        engine.pause()
        engine.undo()
        return
      case 'RESET':
        engine.reset()
        return
      case 'CLEAR':
        engine.clear()
        return
      case 'SPEED_UP':
        engine.speedUp()
        engine.render()
        return
      case 'SPEED_DOWN':
        engine.speedDown()
        engine.render()
        return
      case 'NEXT_PATTERN':
        if (patternIds.length > 0)
        {
          activePatternIndex = (activePatternIndex + 1) % patternIds.length
          activePatternId = patternIds[activePatternIndex] ?? activePatternId
          syncHudContext()
          engine.render()
        }

        return
      case 'INJECT_PATTERN':
      {
        const pattern = registry.get(activePatternId)

        if (pattern !== undefined)
        {
          engine.loadPattern(pattern, { clear: false })
        }

        return
      }
      case 'QUIT':
        stop()
        return
    }
  }

  const start = (): void =>
  {
    if (running)
    {
      return
    }

    running = true
    inputService.start(handleCommand)

    if (options.startPaused)
    {
      engine.pause()
    }
    else
    {
      engine.start()
    }

    engine.render()
    loopTimer = setInterval((): void =>
    {
      engine.tick(performance.now())
    }, FRAME_INTERVAL_MS)
  }

  return {
    engine,
    start,
    stop,
    handleCommand,
    getActivePatternId: () => activePatternId,
  }
}

/* c8 ignore start */
/**
 * Punto de entrada CLI cuando el archivo se ejecuta directamente.
 */
const runCli = (): void =>
{
  const options = parseCliArgs(Bun.argv.slice(2))
  const registry = new PatternRegistry()

  if (options.showHelp)
  {
    console.log(formatHelpText(registry.listIds()))

    return
  }

  const controller = createAppController(options, {
    registry,
    onQuit: (): void =>
    {
      process.exit(0)
    },
  })

  const handleSignal = (): void =>
  {
    controller.stop()
  }

  process.on('SIGINT', handleSignal)
  process.on('SIGTERM', handleSignal)

  controller.start()
}

if (import.meta.main)
{
  runCli()
}
/* c8 ignore stop */
