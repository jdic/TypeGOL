import {
  createHistoryCapacity,
  createTicksPerSecond,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import { ToroidalBoundary } from '@/rules/BoundaryStrategy'
import type { SimulationConfig } from '@/types/global'
import { ConwayRule } from '@/rules/ConwayRule'

/**
 * Valores iniciales por defecto para el motor de simulación.
 */
export const DEFAULT_CONFIG_VALUES = {
  width: 60,
  height: 30,
  ticksPerSecond: 10,
  historyCapacity: 256,
  enableSnapshots: true,
  boundaryType: 'toroidal',
  ruleNotation: 'B3/S23',
} as const

/**
 * Límites permitidos para los parámetros de configuración de la simulación.
 */
export const SIMULATION_LIMITS = {
  minGridWidth: 1,
  maxGridWidth: 2048,
  minGridHeight: 1,
  maxGridHeight: 2048,
  minTicksPerSecond: 0.5,
  maxTicksPerSecond: 120,
  minHistoryCapacity: 0,
  maxHistoryCapacity: 4096,
  speedStepMultiplier: 1.5,
} as const

/**
 * Construye una configuración inmutable con los valores por defecto.
 */
export const createDefaultConfig = (): Readonly<SimulationConfig> =>
{
  return Object.freeze({
    width: createGridWidth(DEFAULT_CONFIG_VALUES.width),
    height: createGridHeight(DEFAULT_CONFIG_VALUES.height),
    rule: new ConwayRule(),
    boundary: new ToroidalBoundary(),
    ticksPerSecond: createTicksPerSecond(DEFAULT_CONFIG_VALUES.ticksPerSecond),
    historyCapacity: createHistoryCapacity(DEFAULT_CONFIG_VALUES.historyCapacity),
    enableSnapshots: DEFAULT_CONFIG_VALUES.enableSnapshots,
  })
}
