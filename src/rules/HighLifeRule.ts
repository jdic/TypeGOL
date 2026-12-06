import { BaseRuleStrategy } from '@/rules/BaseRuleStrategy'
import type { RuleNotation } from '@/types/global'

const HIGHLIFE_NOTATION: RuleNotation = 'B36/S23'
const HIGHLIFE_BIRTH_MASK = (1 << 3) | (1 << 6)
const HIGHLIFE_SURVIVAL_MASK = (1 << 2) | (1 << 3)

/**
 * Regla HighLife (B36/S23).
 */
export class HighLifeRule extends BaseRuleStrategy
{
  /**
   * Inicializa la regla con las máscaras de B36/S23.
   */
  public constructor()
  {
    super(HIGHLIFE_NOTATION, HIGHLIFE_BIRTH_MASK, HIGHLIFE_SURVIVAL_MASK)
  }
}
