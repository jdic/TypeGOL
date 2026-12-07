import {
  type ISimulationStateService,
  type IBoundaryStrategy,
  type SimulationMetrics,
  type SimulationConfig,
  type IHistoryService,
  type TicksPerSecond,
  type IRenderService,
  type IRuleStrategy,
  type IReadonlyGrid,
  type ParsedPattern,
  type Coordinate,
  type CellState,
  type IGrid,
  createGenerationCount,
  createTicksPerSecond,
} from '@/types/global'
import { SimulationStateService } from '@/services/SimulationStateService'
import { HistoryService } from '@/services/HistoryService'
import { SIMULATION_LIMITS } from '@/config/defaults'
import { CustomBSRule } from '@/rules/CustomBSRule'
import { hashGridBuffer } from '@/utils/GridHasher'
import { TimeManager } from '@/utils/TimeManager'
import { Grid } from '@/core/Grid'

/**
 * Dependencias inyectables del motor de simulación.
 */
export interface SimulationEngineDependencies
{
  readonly grid?: IGrid
  readonly stateService?: ISimulationStateService
  readonly historyService?: IHistoryService
  readonly timeManager?: TimeManager
  readonly renderService?: IRenderService
}

/**
 * Opciones para cargar coordenadas directamente sobre el tablero.
 */
export interface LoadCoordinatesOptions
{
  readonly offsetX?: number
  readonly offsetY?: number
  readonly clear?: boolean
}

/**
 * Opciones para cargar un patrón RLE sobre el tablero.
 */
export interface LoadPatternOptions extends LoadCoordinatesOptions
{
  readonly applyRule?: boolean
}

/**
 * Orquestador principal de la simulación celular desacoplado de la capa de E/S.
 */
export class SimulationEngine
{
  private readonly grid: IGrid
  private readonly stateService: ISimulationStateService
  private readonly historyService: IHistoryService
  private readonly timeManager: TimeManager
  private readonly renderService: IRenderService | undefined
  private readonly undoBuffer: Uint8Array
  private readonly initialSnapshot: Uint8Array

  private rule: IRuleStrategy
  private boundary: IBoundaryStrategy

  /**
   * Inicializa el motor, pre-aloca buffers auxiliares y registra el estado inicial.
   */
  public constructor(
    config: Readonly<SimulationConfig>,
    dependencies?: SimulationEngineDependencies,
  )
  {
    this.grid = dependencies?.grid ?? new Grid(config.width, config.height)
    this.rule = config.rule
    this.boundary = config.boundary

    const initialAlive = this.grid.countAliveCells()
    this.stateService = dependencies?.stateService ?? new SimulationStateService(initialAlive)
    this.historyService = dependencies?.historyService ?? new HistoryService(
      config.historyCapacity,
      this.grid.size,
      config.enableSnapshots,
    )
    this.timeManager = dependencies?.timeManager ?? new TimeManager(config.ticksPerSecond)
    this.renderService = dependencies?.renderService

    this.undoBuffer = new Uint8Array(this.grid.size)
    this.initialSnapshot = new Uint8Array(this.grid.size)
    this.initialSnapshot.set(this.grid.getRawBuffer())

    this.recordCurrentState()
    this.renderService?.init()
  }

  /**
   * Inicia la ejecución continua mientras la simulación no esté extinta.
   */
  public start(): void
  {
    if (this.stateService.getStatus() === 'EXTINCT')
    {
      return
    }

    this.stateService.setStatus('RUNNING')
    this.timeManager.reset()
  }

  /**
   * Pausa la simulación si se encuentra en ejecución.
   */
  public pause(): void
  {
    if (this.stateService.getStatus() === 'RUNNING')
    {
      this.stateService.setStatus('PAUSED')
    }
  }

  /**
   * Reanuda la simulación desde estado pausado o inicial.
   */
  public resume(): void
  {
    const status = this.stateService.getStatus()

    if (status === 'PAUSED' || status === 'IDLE')
    {
      this.stateService.setStatus('RUNNING')
      this.timeManager.reset()
    }
  }

  /**
   * Alterna entre ejecución continua y pausa.
   */
  public togglePause(): void
  {
    if (this.stateService.getStatus() === 'RUNNING')
    {
      this.pause()

      return
    }

    if (this.stateService.getStatus() !== 'EXTINCT')
    {
      this.stateService.setStatus('RUNNING')
      this.timeManager.reset()
    }
  }

  /**
   * Avanza una única generación evaluando vecinos y detectando ciclos o extinción.
   */
  public step(): void
  {
    if (this.stateService.getStatus() === 'EXTINCT')
    {
      return
    }

    const rawBuffer = this.grid.getRawBuffer()
    const width = this.grid.width
    const height = this.grid.height
    let aliveCells = 0

    for (let y = 0; y < height; y += 1)
    {
      const rowOffset = y * width

      for (let x = 0; x < width; x += 1)
      {
        const currentState: CellState = (rawBuffer[rowOffset + x] ?? 0) === 1 ? 1 : 0
        const neighbors = this.boundary.countAliveNeighbors(
          rawBuffer,
          x,
          y,
          width,
          height,
        )
        const nextState = this.rule.computeNextState(currentState, neighbors)
        this.grid.setNextCell(x, y, nextState)
        aliveCells += nextState
      }
    }

    this.grid.swapBuffers()
    this.stateService.recordStep(aliveCells)

    const nextBuffer = this.grid.getRawBuffer()
    const cycle = this.historyService.record(hashGridBuffer(nextBuffer), nextBuffer)

    if (aliveCells > 0 && cycle.detected)
    {
      this.stateService.setStatus('STABILIZED')
      this.stateService.setCyclePeriod(cycle.period)
    }

    this.render()
  }

  /**
   * Avanza el reloj por `deltaMs` y ejecuta los ticks correspondientes si está en ejecución.
   */
  public update(deltaMs: number): number
  {
    if (this.stateService.getStatus() !== 'RUNNING')
    {
      return 0
    }

    const pendingSteps = this.timeManager.advance(deltaMs)

    return this.executePendingSteps(pendingSteps)
  }

  /**
   * Evalúa el reloj con la marca monotónica `nowMs` y ejecuta los ticks pendientes.
   */
  public tick(nowMs: number): number
  {
    if (this.stateService.getStatus() !== 'RUNNING')
    {
      return 0
    }

    const pendingSteps = this.timeManager.tick(nowMs)

    return this.executePendingSteps(pendingSteps)
  }

  /**
   * Retrocede al estado inmediato anterior si hay un snapshot disponible.
   */
  public undo(): boolean
  {
    if (!this.historyService.undo(this.undoBuffer))
    {
      return false
    }

    this.grid.loadFromBuffer(this.undoBuffer)

    const currentGeneration = this.stateService.getGeneration()
    const targetGeneration = createGenerationCount(
      currentGeneration > 0 ? currentGeneration - 1 : 0,
    )

    this.stateService.restoreGeneration(targetGeneration, this.grid.countAliveCells())
    this.timeManager.reset()
    this.render()

    return true
  }

  /**
   * Indica si existe al menos un snapshot previo para retroceder.
   */
  public canUndo(): boolean
  {
    return this.historyService.canUndo()
  }

  /**
   * Restaura el tablero al último snapshot inicial guardado y reinicia los servicios.
   */
  public reset(): void
  {
    this.grid.loadFromBuffer(this.initialSnapshot)
    this.reseedFromCurrentGrid()
    this.render()
  }

  /**
   * Limpia por completo el tablero, la semilla inicial y el historial.
   */
  public clear(): void
  {
    this.grid.clear()
    this.initialSnapshot.fill(0)
    this.stateService.reset(0)
    this.historyService.clear()
    this.recordCurrentState()
    this.timeManager.reset()
    this.render()
  }

  /**
   * Modifica una celda puntual del tablero actualizando población e historial.
   */
  public setCell(x: number, y: number, state: CellState): void
  {
    this.grid.setCell(x, y, state)

    const aliveCells = this.grid.countAliveCells()
    const generation = this.stateService.getGeneration()

    if (generation === 0 && this.stateService.getStatus() === 'IDLE')
    {
      this.initialSnapshot.set(this.grid.getRawBuffer())
    }

    this.stateService.restoreGeneration(generation, aliveCells)
    this.recordCurrentState()
    this.render()
  }

  /**
   * Carga o inyecta una lista de coordenadas vivas respetando la topología de bordes.
   */
  public loadCoordinates(
    cells: readonly Coordinate[],
    options?: LoadCoordinatesOptions,
  ): void
  {
    const shouldClear = options?.clear ?? true
    const offsetX = options?.offsetX ?? 0
    const offsetY = options?.offsetY ?? 0
    const width = this.grid.width
    const height = this.grid.height

    if (shouldClear)
    {
      this.grid.clear()
    }

    for (const [x, y] of cells)
    {
      const index = this.boundary.resolveIndex(x + offsetX, y + offsetY, width, height)

      if (index >= 0)
      {
        const resolvedY = Math.floor(index / width)
        const resolvedX = index % width
        this.grid.setCell(resolvedX, resolvedY, 1)
      }
    }

    if (shouldClear)
    {
      this.initialSnapshot.set(this.grid.getRawBuffer())
      this.reseedFromCurrentGrid()
    }
    else
    {
      this.stateService.restoreGeneration(
        this.stateService.getGeneration(),
        this.grid.countAliveCells(),
      )
      this.recordCurrentState()
    }

    this.render()
  }

  /**
   * Carga un patrón decodificado centrándolo por defecto y aplicando su regla si se solicita.
   */
  public loadPattern(
    pattern: ParsedPattern,
    options?: LoadPatternOptions,
  ): void
  {
    if (options?.applyRule === true && pattern.rule !== undefined)
    {
      this.rule = new CustomBSRule(pattern.rule)
    }

    const defaultOffsetX = Math.floor((this.grid.width - pattern.width) / 2)
    const defaultOffsetY = Math.floor((this.grid.height - pattern.height) / 2)

    this.loadCoordinates(pattern.cells, {
      offsetX: options?.offsetX ?? defaultOffsetX,
      offsetY: options?.offsetY ?? defaultOffsetY,
      clear: options?.clear ?? true,
    })
  }

  /**
   * Actualiza la velocidad objetivo validando los límites de configuración.
   */
  public setTicksPerSecond(ticksPerSecond: number): void
  {
    if (
      !Number.isFinite(ticksPerSecond)
      || ticksPerSecond < SIMULATION_LIMITS.minTicksPerSecond
      || ticksPerSecond > SIMULATION_LIMITS.maxTicksPerSecond
    )
    {
      throw new RangeError(
        `TicksPerSecond must be between ${String(SIMULATION_LIMITS.minTicksPerSecond)} and ${String(SIMULATION_LIMITS.maxTicksPerSecond)}, received: ${String(ticksPerSecond)}`,
      )
    }

    this.timeManager.setTicksPerSecond(createTicksPerSecond(ticksPerSecond))
  }

  /**
   * Incrementa la velocidad multiplicando por el factor de paso hasta el máximo permitido.
   */
  public speedUp(): TicksPerSecond
  {
    const next = Math.min(
      SIMULATION_LIMITS.maxTicksPerSecond,
      this.timeManager.getTicksPerSecond() * SIMULATION_LIMITS.speedStepMultiplier,
    )
    const validated = createTicksPerSecond(next)
    this.timeManager.setTicksPerSecond(validated)

    return validated
  }

  /**
   * Reduce la velocidad dividiendo por el factor de paso hasta el mínimo permitido.
   */
  public speedDown(): TicksPerSecond
  {
    const next = Math.max(
      SIMULATION_LIMITS.minTicksPerSecond,
      this.timeManager.getTicksPerSecond() / SIMULATION_LIMITS.speedStepMultiplier,
    )
    const validated = createTicksPerSecond(next)
    this.timeManager.setTicksPerSecond(validated)

    return validated
  }

  /**
   * Reemplaza la estrategia de regla celular en caliente.
   */
  public setRule(rule: IRuleStrategy): void
  {
    this.rule = rule
  }

  /**
   * Reemplaza la estrategia de bordes en caliente.
   */
  public setBoundary(boundary: IBoundaryStrategy): void
  {
    this.boundary = boundary
  }

  /**
   * Expone una vista de solo lectura del tablero actual.
   */
  public getGrid(): IReadonlyGrid
  {
    return this.grid
  }

  /**
   * Retorna la estrategia de regla activa.
   */
  public getRule(): IRuleStrategy
  {
    return this.rule
  }

  /**
   * Retorna la estrategia de bordes activa.
   */
  public getBoundary(): IBoundaryStrategy
  {
    return this.boundary
  }

  /**
   * Retorna una instantánea de las métricas actuales de la simulación.
   */
  public getMetrics(): SimulationMetrics
  {
    const cyclePeriod = this.stateService.getCyclePeriod()

    if (cyclePeriod !== undefined)
    {
      return {
        status: this.stateService.getStatus(),
        generation: this.stateService.getGeneration(),
        aliveCells: this.stateService.getAliveCells(),
        ticksPerSecond: this.timeManager.getTicksPerSecond(),
        cyclePeriod,
      }
    }

    return {
      status: this.stateService.getStatus(),
      generation: this.stateService.getGeneration(),
      aliveCells: this.stateService.getAliveCells(),
      ticksPerSecond: this.timeManager.getTicksPerSecond(),
    }
  }

  /**
   * Invoca el renderizador inyectado con el tablero y las métricas actuales.
   */
  public render(): void
  {
    this.renderService?.render(this.grid, this.getMetrics())
  }

  /**
   * Libera recursos del renderizador inyectado si existe.
   */
  public dispose(): void
  {
    this.renderService?.dispose()
  }

  private executePendingSteps(pendingSteps: number): number
  {
    let executed = 0

    for (let i = 0; i < pendingSteps; i += 1)
    {
      const status = this.stateService.getStatus()

      if (status !== 'RUNNING')
      {
        break
      }

      this.step()
      executed += 1
    }

    return executed
  }

  private reseedFromCurrentGrid(): void
  {
    this.stateService.reset(this.grid.countAliveCells())
    this.historyService.clear()
    this.recordCurrentState()
    this.timeManager.reset()
  }

  private recordCurrentState(): void
  {
    const rawBuffer = this.grid.getRawBuffer()
    this.historyService.record(hashGridBuffer(rawBuffer), rawBuffer)
  }
}
