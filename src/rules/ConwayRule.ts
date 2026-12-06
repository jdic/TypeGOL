import { BaseRuleStrategy } from '@/rules/BaseRuleStrategy'
import type { RuleNotation } from '@/types/global'

const CONWAY_NOTATION: RuleNotation = 'B3/S23'
const CONWAY_BIRTH_MASK = 1 << 3
const CONWAY_SURVIVAL_MASK = (1 << 2) | (1 << 3)

/**
 * Regla clásica de Conway (B3/S23).
 */
export class ConwayRule extends BaseRuleStrategy
{
  /**
   * Inicializa la regla con las máscaras de B3/S23.
   */
  public constructor()
  {
    super(CONWAY_NOTATION, CONWAY_BIRTH_MASK, CONWAY_SURVIVAL_MASK)
  }
}
