import {
  type ISimulationStateService,
  type SimulationStatus,
  type GenerationCount,
  createGenerationCount,
} from '@/types/global'

/**
 * Valida que un valor numérico sea un entero mayor o igual a cero.
 */
const assertNonNegativeInteger = (value: number, label: string): void =>
{
  if (!Number.isInteger(value) || value < 0)
  {
    throw new RangeError(
      `${label} must be an integer >= 0, received: ${String(value)}`,
    )
  }
}

/**
 * Gestiona el estado del ciclo de vida, generación y población viva de la simulación.
 */
export class SimulationStateService implements ISimulationStateService
{
  private status: SimulationStatus
  private generation: GenerationCount
  private aliveCells: number
  private cyclePeriod: number | undefined

  /**
   * Inicializa el servicio en estado `IDLE` y generación `0`.
   */
  public constructor(initialAliveCells = 0)
  {
    assertNonNegativeInteger(initialAliveCells, 'initialAliveCells')
    this.status = 'IDLE'
    this.generation = createGenerationCount(0)
    this.aliveCells = initialAliveCells
    this.cyclePeriod = undefined
  }

  /**
   * Retorna el estado actual de la simulación.
   */
  public getStatus(): SimulationStatus
  {
    return this.status
  }

  /**
   * Retorna el contador de generaciones transcurridas.
   */
  public getGeneration(): GenerationCount
  {
    return this.generation
  }

  /**
   * Retorna la cantidad actual de celdas vivas.
   */
  public getAliveCells(): number
  {
    return this.aliveCells
  }

  /**
   * Retorna el periodo del ciclo detectado cuando la simulación se ha estabilizado.
   */
  public getCyclePeriod(): number | undefined
  {
    return this.cyclePeriod
  }

  /**
   * Actualiza el estado de la simulación y limpia el periodo si deja de estar estabilizada.
   */
  public setStatus(status: SimulationStatus): void
  {
    this.status = status

    if (status !== 'STABILIZED')
    {
      this.cyclePeriod = undefined
    }
  }

  /**
   * Registra o limpia el periodo del ciclo detectado.
   */
  public setCyclePeriod(period: number | undefined): void
  {
    if (period !== undefined && (!Number.isInteger(period) || period < 1))
    {
      throw new RangeError(
        `cyclePeriod must be an integer >= 1, received: ${String(period)}`,
      )
    }

    this.cyclePeriod = period
  }

  /**
   * Avanza una generación y marca `EXTINCT` si la población llega a cero.
   */
  public recordStep(aliveCells: number): void
  {
    assertNonNegativeInteger(aliveCells, 'aliveCells')
    this.generation = createGenerationCount(this.generation + 1)
    this.aliveCells = aliveCells

    if (aliveCells === 0)
    {
      this.status = 'EXTINCT'
      this.cyclePeriod = undefined
    }
  }

  /**
   * Restaura generación y población tras un retroceso en el historial.
   */
  public restoreGeneration(generation: GenerationCount, aliveCells: number): void
  {
    assertNonNegativeInteger(aliveCells, 'aliveCells')
    this.generation = createGenerationCount(generation)
    this.aliveCells = aliveCells
    this.cyclePeriod = undefined

    if (this.status === 'EXTINCT' || this.status === 'STABILIZED')
    {
      this.status = 'PAUSED'
    }
  }

  /**
   * Reinicia el estado a `IDLE` y la generación a cero.
   */
  public reset(aliveCells = 0): void
  {
    assertNonNegativeInteger(aliveCells, 'aliveCells')
    this.status = 'IDLE'
    this.generation = createGenerationCount(0)
    this.aliveCells = aliveCells
    this.cyclePeriod = undefined
  }
}
