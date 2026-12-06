import type {
  IBoundaryStrategy,
  SimulationConfig,
  HistoryCapacity,
  TicksPerSecond,
  IRuleStrategy,
  BoundaryType,
  GridHeight,
  GridWidth,
} from '@/types/global'
import {
  createHistoryCapacity,
  createTicksPerSecond,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import { DEFAULT_CONFIG_VALUES, SIMULATION_LIMITS } from '@/config/defaults'
import { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
import { CustomBSRule } from '@/rules/CustomBSRule'
import { ConwayRule } from '@/rules/ConwayRule'

/**
 * Constructor fluido y validado de configuraciones inmutables de simulación.
 */
export class ConfigBuilder
{
  private width: GridWidth
  private height: GridHeight
  private rule: IRuleStrategy
  private boundary: IBoundaryStrategy
  private ticksPerSecond: TicksPerSecond
  private historyCapacity: HistoryCapacity
  private enableSnapshots: boolean

  /**
   * Inicializa el builder con los valores base de `DEFAULT_CONFIG_VALUES`.
   */
  public constructor()
  {
    this.width = createGridWidth(DEFAULT_CONFIG_VALUES.width)
    this.height = createGridHeight(DEFAULT_CONFIG_VALUES.height)
    this.rule = new ConwayRule()
    this.boundary = new ToroidalBoundary()
    this.ticksPerSecond = createTicksPerSecond(DEFAULT_CONFIG_VALUES.ticksPerSecond)
    this.historyCapacity = createHistoryCapacity(DEFAULT_CONFIG_VALUES.historyCapacity)
    this.enableSnapshots = DEFAULT_CONFIG_VALUES.enableSnapshots
  }

  /**
   * Crea un nuevo builder copiando los valores de una configuración existente.
   */
  public static from(config: Readonly<SimulationConfig>): ConfigBuilder
  {
    const builder = new ConfigBuilder()
    builder.width = config.width
    builder.height = config.height
    builder.rule = config.rule
    builder.boundary = config.boundary
    builder.ticksPerSecond = config.ticksPerSecond
    builder.historyCapacity = config.historyCapacity
    builder.enableSnapshots = config.enableSnapshots

    return builder
  }

  /**
   * Establece el ancho del tablero validando contra los límites permitidos.
   */
  public withWidth(width: number): this
  {
    if (
      !Number.isInteger(width)
      || width < SIMULATION_LIMITS.minGridWidth
      || width > SIMULATION_LIMITS.maxGridWidth
    )
    {
      throw new RangeError(
        `GridWidth must be an integer between ${String(SIMULATION_LIMITS.minGridWidth)} and ${String(SIMULATION_LIMITS.maxGridWidth)}, received: ${String(width)}`,
      )
    }

    this.width = createGridWidth(width)

    return this
  }

  /**
   * Establece el alto del tablero validando contra los límites permitidos.
   */
  public withHeight(height: number): this
  {
    if (
      !Number.isInteger(height)
      || height < SIMULATION_LIMITS.minGridHeight
      || height > SIMULATION_LIMITS.maxGridHeight
    )
    {
      throw new RangeError(
        `GridHeight must be an integer between ${String(SIMULATION_LIMITS.minGridHeight)} and ${String(SIMULATION_LIMITS.maxGridHeight)}, received: ${String(height)}`,
      )
    }

    this.height = createGridHeight(height)

    return this
  }

  /**
   * Establece ancho y alto del tablero en una sola llamada.
   */
  public withDimensions(width: number, height: number): this
  {
    return this.withWidth(width).withHeight(height)
  }

  /**
   * Asigna una instancia concreta de estrategia de regla celular.
   */
  public withRule(rule: IRuleStrategy): this
  {
    this.rule = rule

    return this
  }

  /**
   * Compila y asigna una regla a partir de su notación `B.../S...`.
   */
  public withRuleNotation(notation: string): this
  {
    this.rule = new CustomBSRule(notation)

    return this
  }

  /**
   * Asigna una instancia concreta de estrategia de bordes.
   */
  public withBoundary(boundary: IBoundaryStrategy): this
  {
    this.boundary = boundary

    return this
  }

  /**
   * Selecciona la estrategia de bordes según su identificador.
   */
  public withBoundaryType(type: BoundaryType): this
  {
    this.boundary = type === 'toroidal' ? new ToroidalBoundary() : new BoundedBoundary()

    return this
  }

  /**
   * Establece la frecuencia objetivo en ticks por segundo dentro del rango permitido.
   */
  public withTicksPerSecond(ticksPerSecond: number): this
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

    this.ticksPerSecond = createTicksPerSecond(ticksPerSecond)

    return this
  }

  /**
   * Establece la capacidad máxima del historial de generaciones.
   */
  public withHistoryCapacity(capacity: number): this
  {
    if (
      !Number.isInteger(capacity)
      || capacity < SIMULATION_LIMITS.minHistoryCapacity
      || capacity > SIMULATION_LIMITS.maxHistoryCapacity
    )
    {
      throw new RangeError(
        `HistoryCapacity must be an integer between ${String(SIMULATION_LIMITS.minHistoryCapacity)} and ${String(SIMULATION_LIMITS.maxHistoryCapacity)}, received: ${String(capacity)}`,
      )
    }

    this.historyCapacity = createHistoryCapacity(capacity)

    return this
  }

  /**
   * Habilita o deshabilita el almacenamiento de snapshots para retroceso paso a paso.
   */
  public withSnapshots(enabled: boolean): this
  {
    this.enableSnapshots = enabled

    return this
  }

  /**
   * Construye y congela la configuración final de simulación.
   */
  public build(): Readonly<SimulationConfig>
  {
    return Object.freeze({
      width: this.width,
      height: this.height,
      rule: this.rule,
      boundary: this.boundary,
      ticksPerSecond: this.ticksPerSecond,
      historyCapacity: this.historyCapacity,
      enableSnapshots: this.enableSnapshots,
    })
  }
}
