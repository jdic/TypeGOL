export {
    createGenerationCount,
    createHistoryCapacity,
    createTicksPerSecond,
    createGridHeight,
    createGridWidth,
} from '@/types/global'
export type {
    ISimulationStateService,
    CycleDetectionResult,
    InputCommandHandler,
    IBoundaryStrategy,
    SimulationMetrics,
    SimulationStatus,
    SimulationConfig,
    GenerationCount,
    HistoryCapacity,
    IHistoryService,
    PatternMetadata,
    IRenderService,
    TicksPerSecond,
    ParsedPattern,
    IReadonlyGrid,
    IRuleStrategy,
    IInputService,
    BoundaryType,
    InputCommand,
    RuleNotation,
    Coordinate,
    GridHeight,
    CellState,
    GridWidth,
    IGrid,
} from '@/types/global'

/**
 * Versión pública del motor Game of Life v2.
 */
export const ENGINE_VERSION = '0.1.0'
