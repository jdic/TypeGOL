/**
 * Estado discreto de una celda en el autómata celular (0 = muerta, 1 = viva).
 */
export type CellState = 0 | 1

/**
 * Notación estándar Birth/Survival para reglas celulares (ej. 'B3/S23').
 */
export type RuleNotation = `B${string}/S${string}`

/**
 * Topologías de borde soportadas para el cálculo de vecindad.
 */
export type BoundaryType = 'toroidal' | 'bounded'

/**
 * Estados del ciclo de vida de la simulación.
 */
export type SimulationStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'EXTINCT' | 'STABILIZED'

declare const GRID_WIDTH_BRAND: unique symbol
declare const GRID_HEIGHT_BRAND: unique symbol
declare const GENERATION_COUNT_BRAND: unique symbol
declare const TICKS_PER_SECOND_BRAND: unique symbol
declare const HISTORY_CAPACITY_BRAND: unique symbol

/**
 * Ancho validado del tablero en celdas (entero >= 1).
 */
export type GridWidth = number & { readonly [GRID_WIDTH_BRAND]: 'GridWidth' }

/**
 * Alto validado del tablero en celdas (entero >= 1).
 */
export type GridHeight = number & { readonly [GRID_HEIGHT_BRAND]: 'GridHeight' }

/**
 * Contador validado de generaciones transcurridas (entero >= 0).
 */
export type GenerationCount = number & { readonly [GENERATION_COUNT_BRAND]: 'GenerationCount' }

/**
 * Frecuencia objetivo de simulación en ticks por segundo (número finito > 0).
 */
export type TicksPerSecond = number & { readonly [TICKS_PER_SECOND_BRAND]: 'TicksPerSecond' }

/**
 * Capacidad máxima del buffer circular de historial (entero >= 0).
 */
export type HistoryCapacity = number & { readonly [HISTORY_CAPACITY_BRAND]: 'HistoryCapacity' }

/**
 * Valida y construye un ancho de tablero (`GridWidth`).
 */
export function createGridWidth(value: number): GridWidth
{
    if (!Number.isInteger(value) || value < 1)
    {
        throw new RangeError(`GridWidth must be an integer >= 1, received: ${String(value)}`)
    }

    return value as GridWidth
}

/**
 * Valida y construye un alto de tablero (`GridHeight`).
 */
export function createGridHeight(value: number): GridHeight
{
    if (!Number.isInteger(value) || value < 1)
    {
        throw new RangeError(`GridHeight must be an integer >= 1, received: ${String(value)}`)
    }

    return value as GridHeight
}

/**
 * Valida y construye un contador de generaciones (`GenerationCount`).
 */
export function createGenerationCount(value: number): GenerationCount
{
    if (!Number.isInteger(value) || value < 0)
    {
        throw new RangeError(`GenerationCount must be an integer >= 0, received: ${String(value)}`)
    }

    return value as GenerationCount
}

/**
 * Valida y construye una frecuencia de ticks por segundo (`TicksPerSecond`).
 */
export function createTicksPerSecond(value: number): TicksPerSecond
{
    if (!Number.isFinite(value) || value <= 0)
    {
        throw new RangeError(`TicksPerSecond must be a finite number > 0, received: ${String(value)}`)
    }

    return value as TicksPerSecond
}

/**
 * Valida y construye una capacidad de historial (`HistoryCapacity`).
 */
export function createHistoryCapacity(value: number): HistoryCapacity
{
    if (!Number.isInteger(value) || value < 0)
    {
        throw new RangeError(`HistoryCapacity must be an integer >= 0, received: ${String(value)}`)
    }

    return value as HistoryCapacity
}

/**
 * Coordenada discreta inmutable `[x, y]` dentro del tablero.
 */
export type Coordinate = readonly [x: number, y: number]

/**
 * Metadatos extraídos de la cabecera de un patrón RLE.
 */
export interface PatternMetadata
{
    readonly name?: string
    readonly author?: string
    readonly comments: readonly string[]
}

/**
 * Representación normalizada de un patrón decodificado desde formato RLE.
 */
export interface ParsedPattern
{
    readonly width: GridWidth
    readonly height: GridHeight
    readonly cells: readonly Coordinate[]
    readonly rule?: RuleNotation
    readonly metadata: PatternMetadata
}

/**
 * Vista de solo lectura sobre el tablero para renderizado y cálculo de reglas.
 */
export interface IReadonlyGrid
{
    readonly width: GridWidth
    readonly height: GridHeight
    readonly size: number
    getCell(x: number, y: number): CellState
    getRawBuffer(): Readonly<Uint8Array>
    countAliveCells(): number
}

/**
 * Contrato completo del tablero con soporte de Double Buffering.
 */
export interface IGrid extends IReadonlyGrid
{
    setCell(x: number, y: number, state: CellState): void
    setNextCell(x: number, y: number, state: CellState): void
    swapBuffers(): void
    clear(): void
    loadFromBuffer(source: Readonly<Uint8Array>): void
}

/**
 * Estrategia para evaluar la transición de estado de una celda.
 */
export interface IRuleStrategy
{
    readonly notation: RuleNotation
    computeNextState(currentState: CellState, aliveNeighbors: number): CellState
}

/**
 * Estrategia de topología de bordes libre de allocaciones en el hot loop.
 */
export interface IBoundaryStrategy
{
    readonly type: BoundaryType
    resolveIndex(x: number, y: number, width: number, height: number): number
    countAliveNeighbors(
        buffer: Readonly<Uint8Array>,
        x: number,
        y: number,
        width: number,
        height: number,
    ): number
}

/**
 * Configuración inmutable requerida para inicializar el motor de simulación.
 */
export interface SimulationConfig
{
    readonly width: GridWidth
    readonly height: GridHeight
    readonly rule: IRuleStrategy
    readonly boundary: IBoundaryStrategy
    readonly ticksPerSecond: TicksPerSecond
    readonly historyCapacity: HistoryCapacity
    readonly enableSnapshots: boolean
}

/**
 * Métricas observables de la simulación entregadas al renderizador en cada ciclo.
 */
export interface SimulationMetrics
{
    readonly status: SimulationStatus
    readonly generation: GenerationCount
    readonly aliveCells: number
    readonly ticksPerSecond: TicksPerSecond
    readonly cyclePeriod?: number
}

/**
 * Resultado de la verificación de ciclos sobre el historial de hashes.
 */
export type CycleDetectionResult =
    | {
        readonly detected: true
        readonly period: number
    }
    | {
        readonly detected: false
    }

/**
 * Servicio de dominio que gestiona el estado y contadores de la simulación.
 */
export interface ISimulationStateService
{
    getStatus(): SimulationStatus
    getGeneration(): GenerationCount
    getAliveCells(): number
    getCyclePeriod(): number | undefined
    setStatus(status: SimulationStatus): void
    setCyclePeriod(period: number | undefined): void
    recordStep(aliveCells: number): void
    restoreGeneration(generation: GenerationCount, aliveCells: number): void
    reset(aliveCells?: number): void
}

/**
 * Servicio de historial mediante ring buffer de hashes 64-bit y snapshots opcionales.
 */
export interface IHistoryService
{
    readonly capacity: HistoryCapacity
    readonly snapshotsEnabled: boolean
    record(hash: bigint, buffer?: Readonly<Uint8Array>): CycleDetectionResult
    canUndo(): boolean
    undo(targetBuffer: Uint8Array): boolean
    clear(): void
}

/**
 * Comandos de alto nivel emitidos por un adaptador de entrada hacia la aplicación.
 */
export type InputCommand =
    | 'TOGGLE_PAUSE'
    | 'STEP'
    | 'UNDO'
    | 'RESET'
    | 'CLEAR'
    | 'SPEED_UP'
    | 'SPEED_DOWN'
    | 'INJECT_PATTERN'
    | 'NEXT_PATTERN'
    | 'QUIT'

/**
 * Callback invocado cuando el adaptador de entrada traduce una acción del usuario.
 */
export type InputCommandHandler = (command: InputCommand) => void

/**
 * Contrato de presentación desacoplado del motor de simulación.
 */
export interface IRenderService
{
    init(): void
    render(grid: IReadonlyGrid, metrics: SimulationMetrics): void
    dispose(): void
}

/**
 * Contrato de captura de entrada desacoplado del motor de simulación.
 */
export interface IInputService
{
    start(onCommand: InputCommandHandler): void
    stop(): void
}
