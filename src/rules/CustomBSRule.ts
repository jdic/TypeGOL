import { BaseRuleStrategy } from '@/rules/BaseRuleStrategy'
import type { RuleNotation } from '@/types/global'

const RULE_NOTATION_PATTERN = /^[Bb]([0-8]*)\/[Ss]([0-8]*)$/

/**
 * Resultado normalizado del análisis de una regla en notación B.../S....
 */
export type ParsedRuleNotation = {
  readonly notation: RuleNotation
  readonly birthMask: number
  readonly survivalMask: number
}

/**
 * Convierte una cadena de dígitos `0-8` en un bitmask de 9 bits.
 */
const buildRuleMask = (digits: string): number =>
{
  let mask = 0

  for (const char of digits)
  {
    const count = Number(char)
    mask |= 1 << count
  }

  return mask
}

/**
 * Serializa un bitmask de 9 bits en dígitos ordenados de menor a mayor.
 */
const formatMaskDigits = (mask: number): string =>
{
  let digits = ''

  for (let i = 0; i <= 8; i += 1)
  {
    if (((mask >> i) & 1) === 1)
    {
      digits += String(i)
    }
  }

  return digits
}

/**
 * Valida y compila una notación `B.../S...` a su forma canónica y bitmasks.
 */
export const parseRuleNotation = (raw: string): ParsedRuleNotation =>
{
  const trimmed = raw.trim()
  const match = RULE_NOTATION_PATTERN.exec(trimmed)

  if (match === null)
  {
    throw new SyntaxError(
      `Invalid rule notation "${raw}". Expected format "B[0-8]*/S[0-8]*"`,
    )
  }

  const birthDigits = match[1] ?? ''
  const survivalDigits = match[2] ?? ''
  const birthMask = buildRuleMask(birthDigits)
  const survivalMask = buildRuleMask(survivalDigits)
  const canonicalNotation: RuleNotation = `B${formatMaskDigits(birthMask)}/S${formatMaskDigits(survivalMask)}`

  return {
    notation: canonicalNotation,
    birthMask,
    survivalMask,
  }
}

/**
 * Regla parametrizable mediante notación `B.../S...`.
 */
export class CustomBSRule extends BaseRuleStrategy
{
  /**
   * Valida la notación recibida y construye las máscaras de transición.
   */
  public constructor(notation: string)
  {
    const parsed = parseRuleNotation(notation)
    super(parsed.notation, parsed.birthMask, parsed.survivalMask)
  }
}
