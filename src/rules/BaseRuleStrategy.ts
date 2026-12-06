import type { CellState, IRuleStrategy, RuleNotation } from '@/types/global'

/**
 * Clase base para reglas celulares evaluadas con bitmasks de 9 bits.
 */
export abstract class BaseRuleStrategy implements IRuleStrategy
{
  public readonly notation: RuleNotation
  protected readonly birthMask: number
  protected readonly survivalMask: number

  /**
   * Inicializa la regla con su notación y sus máscaras de nacimiento y supervivencia.
   */
  protected constructor(
    notation: RuleNotation,
    birthMask: number,
    survivalMask: number,
  )
  {
    this.notation = notation
    this.birthMask = birthMask
    this.survivalMask = survivalMask
  }

  /**
   * Evalúa el siguiente estado de una celda en O(1) mediante desplazamiento de bits.
   */
  public computeNextState(currentState: CellState, aliveNeighbors: number): CellState
  {
    if (aliveNeighbors < 0 || aliveNeighbors > 8)
    {
      return 0
    }

    const mask = currentState === 1 ? this.survivalMask : this.birthMask

    return ((mask >> aliveNeighbors) & 1) === 1 ? 1 : 0
  }
}
