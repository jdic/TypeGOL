import type { TicksPerSecond } from '@/types/global'

const MILLISECONDS_PER_SECOND = 1000
const DEFAULT_MAX_STEPS_PER_UPDATE = 5

/**
 * Controla el paso temporal fijo (Fixed Timestep) para la simulación.
 */
export class TimeManager
{
  private ticksPerSecond: TicksPerSecond
  private stepIntervalMs: number
  private accumulatorMs: number
  private lastTimestampMs: number | null
  private readonly maxStepsPerUpdate: number

  /**
   * Inicializa el acumulador con una frecuencia objetivo y tope de pasos por actualización.
   */
  public constructor(
    ticksPerSecond: TicksPerSecond,
    maxStepsPerUpdate: number = DEFAULT_MAX_STEPS_PER_UPDATE,
  )
  {
    if (!Number.isInteger(maxStepsPerUpdate) || maxStepsPerUpdate < 1)
    {
      throw new RangeError(
        `maxStepsPerUpdate must be an integer >= 1, received: ${String(maxStepsPerUpdate)}`,
      )
    }

    this.ticksPerSecond = ticksPerSecond
    this.stepIntervalMs = MILLISECONDS_PER_SECOND / ticksPerSecond
    this.maxStepsPerUpdate = maxStepsPerUpdate
    this.accumulatorMs = 0
    this.lastTimestampMs = null
  }

  /**
   * Retorna la frecuencia configurada en ticks por segundo.
   */
  public getTicksPerSecond(): TicksPerSecond
  {
    return this.ticksPerSecond
  }

  /**
   * Retorna la duración de un tick en milisegundos.
   */
  public getStepIntervalMs(): number
  {
    return this.stepIntervalMs
  }

  /**
   * Retorna el tiempo acumulado pendiente en milisegundos.
   */
  public getAccumulatorMs(): number
  {
    return this.accumulatorMs
  }

  /**
   * Actualiza la frecuencia objetivo y acota el acumulador al nuevo límite máximo.
   */
  public setTicksPerSecond(ticksPerSecond: TicksPerSecond): void
  {
    this.ticksPerSecond = ticksPerSecond
    this.stepIntervalMs = MILLISECONDS_PER_SECOND / ticksPerSecond

    const maxAccumulatedMs = this.stepIntervalMs * this.maxStepsPerUpdate

    if (this.accumulatorMs > maxAccumulatedMs)
    {
      this.accumulatorMs = maxAccumulatedMs
    }
  }

  /**
   * Suma `deltaMs` al acumulador y retorna cuántos ticks fijos deben ejecutarse.
   */
  public advance(deltaMs: number): number
  {
    if (!Number.isFinite(deltaMs) || deltaMs < 0)
    {
      throw new RangeError(
        `deltaMs must be a finite number >= 0, received: ${String(deltaMs)}`,
      )
    }

    const maxAccumulatedMs = this.stepIntervalMs * this.maxStepsPerUpdate
    this.accumulatorMs = Math.min(this.accumulatorMs + deltaMs, maxAccumulatedMs)

    let steps = 0

    while (this.accumulatorMs >= this.stepIntervalMs && steps < this.maxStepsPerUpdate)
    {
      this.accumulatorMs -= this.stepIntervalMs
      steps += 1
    }

    return steps
  }

  /**
   * Calcula los ticks pendientes a partir de una marca de tiempo monotónica en milisegundos.
   */
  public tick(nowMs: number): number
  {
    if (!Number.isFinite(nowMs))
    {
      throw new RangeError(
        `nowMs must be a finite number, received: ${String(nowMs)}`,
      )
    }

    if (this.lastTimestampMs === null)
    {
      this.lastTimestampMs = nowMs

      return 0
    }

    const deltaMs = nowMs - this.lastTimestampMs
    this.lastTimestampMs = nowMs

    if (deltaMs <= 0)
    {
      return 0
    }

    return this.advance(deltaMs)
  }

  /**
   * Reinicia el acumulador y la última marca de tiempo registrada.
   */
  public reset(): void
  {
    this.accumulatorMs = 0
    this.lastTimestampMs = null
  }
}
