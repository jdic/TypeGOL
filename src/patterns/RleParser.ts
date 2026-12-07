import {
  type PatternMetadata,
  type ParsedPattern,
  type RuleNotation,
  type Coordinate,
  type GridHeight,
  type GridWidth,
  createGridHeight,
  createGridWidth,
} from '@/types/global'
import { parseRuleNotation } from '@/rules/CustomBSRule'

const HEADER_PATTERN = /^x\s*=\s*(-?\d+)\s*,\s*y\s*=\s*(-?\d+)(?:\s*,\s*rule\s*=\s*(.+))?$/i
const SURVIVAL_BIRTH_PATTERN = /^([0-8]*)\/([0-8]*)$/

type ParsedHeader = {
  readonly width: GridWidth
  readonly height: GridHeight
  readonly rule?: RuleNotation
}

/**
 * Normaliza la regla declarada en una cabecera RLE a notación `B.../S...`.
 */
const normalizeRleRule = (rawRule: string): RuleNotation =>
{
  const trimmed = rawRule.trim()
  const sbMatch = SURVIVAL_BIRTH_PATTERN.exec(trimmed)

  if (sbMatch !== null)
  {
    const survival = sbMatch[1] ?? ''
    const birth = sbMatch[2] ?? ''

    return parseRuleNotation(`B${birth}/S${survival}`).notation
  }

  return parseRuleNotation(trimmed).notation
}

/**
 * Analiza la línea de cabecera `x = ..., y = ...[, rule = ...]`.
 */
const parseHeaderLine = (line: string): ParsedHeader =>
{
  const match = HEADER_PATTERN.exec(line)

  if (match === null)
  {
    throw new SyntaxError(`Invalid RLE header line: "${line}"`)
  }

  const rawWidth = Number(match[1])
  const rawHeight = Number(match[2])

  if (!Number.isInteger(rawWidth) || rawWidth < 1 || !Number.isInteger(rawHeight) || rawHeight < 1)
  {
    throw new RangeError(
      `RLE dimensions must be integers >= 1, received: ${String(rawWidth)}x${String(rawHeight)}`,
    )
  }

  const width = createGridWidth(rawWidth)
  const height = createGridHeight(rawHeight)
  const rawRule = match[3]

  if (rawRule !== undefined)
  {
    return {
      width,
      height,
      rule: normalizeRleRule(rawRule),
    }
  }

  return {
    width,
    height,
  }
}

/**
 * Decodifica una cadena en formato Run Length Encoded (`.rle`) a un patrón normalizado.
 */
export const parseRle = (input: string): ParsedPattern =>
{
  const lines = input.split(/\r?\n/)
  const comments: string[] = []
  let name: string | undefined
  let author: string | undefined
  let header: ParsedHeader | undefined
  let bodyStartIndex = lines.length

  for (let i = 0; i < lines.length; i += 1)
  {
    const trimmed = (lines[i] ?? '').trim()

    if (trimmed.length === 0)
    {
      continue
    }

    if (trimmed.startsWith('#'))
    {
      const tag = trimmed[1] ?? ''
      const content = trimmed.slice(2).trim()

      if (tag === 'N' || tag === 'n')
      {
        name = content
      }
      else if (tag === 'O' || tag === 'o')
      {
        author = content
      }
      else
      {
        comments.push(content)
      }

      continue
    }

    header = parseHeaderLine(trimmed)
    bodyStartIndex = i + 1
    break
  }

  if (header === undefined)
  {
    throw new SyntaxError('Missing RLE header line')
  }

  const body = lines.slice(bodyStartIndex).join('')
  const cells: Coordinate[] = []
  let x = 0
  let y = 0
  let countBuffer = ''
  let terminated = false

  for (const char of body)
  {
    if (char === ' ' || char === '\t')
    {
      continue
    }

    if (char >= '0' && char <= '9')
    {
      countBuffer += char
      continue
    }

    const hasExplicitCount = countBuffer.length > 0
    const count = hasExplicitCount ? Number(countBuffer) : 1
    countBuffer = ''

    if (hasExplicitCount && count < 1)
    {
      throw new SyntaxError(`Invalid RLE run count: 0 before "${char}"`)
    }

    if (char === 'b' || char === 'B')
    {
      x += count
      continue
    }

    if (char === 'o' || char === 'O')
    {
      if (y >= header.height || x + count > header.width)
      {
        throw new RangeError(
          `RLE live cells exceed declared bounds ${String(header.width)}x${String(header.height)} at (${String(x)}, ${String(y)})`,
        )
      }

      for (let offset = 0; offset < count; offset += 1)
      {
        cells.push([x + offset, y])
      }

      x += count
      continue
    }

    if (char === '$')
    {
      y += count
      x = 0
      continue
    }

    if (char === '!')
    {
      terminated = true
      break
    }

    throw new SyntaxError(`Unexpected RLE token "${char}"`)
  }

  if (!terminated)
  {
    throw new SyntaxError('Missing "!" terminator in RLE body')
  }

  const metadata: PatternMetadata = {
    ...(name !== undefined ? { name } : {}),
    ...(author !== undefined ? { author } : {}),
    comments,
  }

  return {
    width: header.width,
    height: header.height,
    cells,
    ...(header.rule !== undefined ? { rule: header.rule } : {}),
    metadata,
  }
}
