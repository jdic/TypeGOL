export {
  type TerminalInputOptions,
  mapInputChunkToCommands,
  TerminalInputService,
  DEFAULT_KEY_BINDINGS,
  type ITerminalInput,
} from '@/adapters/TerminalInputService'
export {
  type TerminalRenderOptions,
  type TerminalHudContext,
  type TerminalRenderMode,
  TerminalRenderService,
  type ITerminalOutput,
  ANSI_SEQUENCES,
} from '@/adapters/TerminalRenderService'
export {
  type BuiltinPatternId,
  BUILTIN_PATTERN_RLES,
  PatternRegistry,
} from '@/patterns/PatternRegistry'
export type {
  SimulationEngineDependencies,
  LoadCoordinatesOptions,
  LoadPatternOptions,
} from '@/core/SimulationEngine'
export { SimulationStateService } from '@/services/SimulationStateService'
export {
  DEFAULT_CONFIG_VALUES,
  createDefaultConfig,
  SIMULATION_LIMITS,
} from '@/config/defaults'
export {
  assertCoordinateWithinBounds,
  isCoordinateWithinBounds,
  toLinearIndex,
} from '@/utils/CoordinateValidator'
export { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
export { CustomBSRule, parseRuleNotation } from '@/rules/CustomBSRule'
export { SimulationEngine } from '@/core/SimulationEngine'
export { hashGrid, hashGridBuffer } from '@/utils/GridHasher'
export { HistoryService } from '@/services/HistoryService'
export type { ParsedRuleNotation } from '@/rules/CustomBSRule'
export { BaseRuleStrategy } from '@/rules/BaseRuleStrategy'
export { ConfigBuilder } from '@/config/ConfigBuilder'
export { HighLifeRule } from '@/rules/HighLifeRule'
export { TimeManager } from '@/utils/TimeManager'
export { ConwayRule } from '@/rules/ConwayRule'
export { parseRle } from '@/patterns/RleParser'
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
export { Grid } from '@/core/Grid'

/**
 * Versión pública del motor.
 */
export const ENGINE_VERSION = '0.1.0'
