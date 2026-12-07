import type { ParsedPattern } from '@/types/global'
import { parseRle } from '@/patterns/RleParser'

/**
 * Identificadores de los patrones clásicos incluidos en el catálogo base.
 */
export type BuiltinPatternId =
  | 'glider'
  | 'blinker'
  | 'toad'
  | 'beacon'
  | 'pulsar'
  | 'lwss'
  | 'gosper-glider-gun'
  | 'r-pentomino'
  | 'replicator'

/**
 * Definiciones RLE estándar de los patrones incluidos por defecto.
 */
export const BUILTIN_PATTERN_RLES: Readonly<Record<BuiltinPatternId, string>> = {
  'glider': [
    '#N Glider',
    '#O Richard K. Guy',
    '#C Smallest spaceship in Conway Life.',
    'x = 3, y = 3, rule = B3/S23',
    'bob$2bo$3o!',
  ].join('\n'),
  'blinker': [
    '#N Blinker',
    '#O John Conway',
    '#C Period-2 oscillator.',
    'x = 3, y = 1, rule = B3/S23',
    '3o!',
  ].join('\n'),
  'toad': [
    '#N Toad',
    '#O Simon Norton',
    '#C Period-2 oscillator.',
    'x = 4, y = 2, rule = B3/S23',
    'b3o$3o!',
  ].join('\n'),
  'beacon': [
    '#N Beacon',
    '#O John Conway',
    '#C Period-2 oscillator.',
    'x = 4, y = 4, rule = B3/S23',
    '2o2b$2o2b$2b2o$2b2o!',
  ].join('\n'),
  'pulsar': [
    '#N Pulsar',
    '#O John Conway',
    '#C Period-3 oscillator.',
    'x = 13, y = 13, rule = B3/S23',
    '2b3o3b3o2b$13b$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b$13b$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo$13b$2b3o3b3o!',
  ].join('\n'),
  'lwss': [
    '#N Lightweight Spaceship',
    '#O John Conway',
    '#C Orthogonal period-4 spaceship.',
    'x = 5, y = 4, rule = B3/S23',
    'bo2bo$o4b$o3bo$4o!',
  ].join('\n'),
  'gosper-glider-gun': [
    '#N Gosper Glider Gun',
    '#O Bill Gosper',
    '#C First known finite pattern with unbounded growth.',
    'x = 36, y = 9, rule = B3/S23',
    '24bo11b$22bobo11b$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o14b$2o8bo3bob2o4bobo11b$10bo5bo7bo11b$11bo3bo20b$12b2o!',
  ].join('\n'),
  'r-pentomino': [
    '#N R-pentomino',
    '#O John Conway',
    '#C Classic methuselah lasting 1103 generations.',
    'x = 3, y = 3, rule = B3/S23',
    'b2o$2o$bo!',
  ].join('\n'),
  'replicator': [
    '#N HighLife Replicator',
    '#O Nathan Thompson',
    '#C Replicates into two copies every 12 generations under HighLife.',
    'x = 5, y = 5, rule = B36/S23',
    '2b3o$bo2bo$o3bo$o2bo$3o!',
  ].join('\n'),
}

/**
 * Normaliza identificadores de patrones para búsqueda insensible a mayúsculas.
 */
const normalizePatternId = (id: string): string =>
{
  const normalized = id.trim().toLowerCase()

  if (normalized.length === 0)
  {
    throw new RangeError('Pattern id must be a non-empty string')
  }

  return normalized
}

/**
 * Catálogo en memoria de patrones decodificados para carga e inyección en el motor.
 */
export class PatternRegistry
{
  private readonly patterns = new Map<string, ParsedPattern>()

  /**
   * Inicializa el catálogo cargando opcionalmente los patrones clásicos integrados.
   */
  public constructor(loadBuiltins = true)
  {
    if (!loadBuiltins)
    {
      return
    }

    for (const [id, rle] of Object.entries(BUILTIN_PATTERN_RLES))
    {
      this.registerRle(id, rle)
    }
  }

  /**
   * Registra o reemplaza un patrón previamente decodificado bajo el identificador dado.
   */
  public register(id: string, pattern: ParsedPattern): void
  {
    this.patterns.set(normalizePatternId(id), pattern)
  }

  /**
   * Decodifica una cadena RLE y registra el patrón resultante en el catálogo.
   */
  public registerRle(id: string, rle: string): ParsedPattern
  {
    const parsed = parseRle(rle)
    this.register(id, parsed)

    return parsed
  }

  /**
   * Obtiene un patrón por identificador o `undefined` si no existe.
   */
  public get(id: string): ParsedPattern | undefined
  {
    return this.patterns.get(normalizePatternId(id))
  }

  /**
   * Obtiene un patrón por identificador o lanza `RangeError` si no está registrado.
   */
  public getOrThrow(id: string): ParsedPattern
  {
    const normalized = normalizePatternId(id)
    const pattern = this.patterns.get(normalized)

    if (pattern === undefined)
    {
      throw new RangeError(`Pattern "${normalized}" is not registered`)
    }

    return pattern
  }

  /**
   * Indica si existe un patrón registrado bajo el identificador indicado.
   */
  public has(id: string): boolean
  {
    return this.patterns.has(normalizePatternId(id))
  }

  /**
   * Retorna los identificadores de todos los patrones registrados.
   */
  public listIds(): readonly string[]
  {
    return Array.from(this.patterns.keys())
  }

  /**
   * Retorna todos los patrones registrados en orden de inserción.
   */
  public list(): readonly ParsedPattern[]
  {
    return Array.from(this.patterns.values())
  }
}
