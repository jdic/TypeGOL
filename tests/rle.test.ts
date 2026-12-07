import { BUILTIN_PATTERN_RLES, PatternRegistry } from '@/patterns/PatternRegistry'
import { SimulationEngine } from '@/core/SimulationEngine'
import { ConfigBuilder } from '@/config/ConfigBuilder'
import { parseRle } from '@/patterns/RleParser'
import { describe, expect, it } from 'bun:test'

describe('RleParser', (): void =>
{
  it('parses metadata, multiline body, run counts, multiple line jumps, and trailing text', (): void =>
  {
    const rle = [
      '',
      '#N Test Glider',
      '#O @jdic',
      '#C First comment',
      '#c Second comment',
      'x = 3, y = 4, rule = B3/S23',
      'bob2$',
      '2bo$',
      '3o! ignored trailing notes',
    ].join('\r\n')

    const parsed = parseRle(rle)

    expect(Number(parsed.width)).toBe(3)
    expect(Number(parsed.height)).toBe(4)
    expect(parsed.rule).toBe('B3/S23')
    expect(parsed.metadata).toEqual({
      name: 'Test Glider',
      author: '@jdic',
      comments: ['First comment', 'Second comment'],
    })
    expect(parsed.cells).toEqual([
      [1, 0],
      [2, 2],
      [0, 3],
      [1, 3],
      [2, 3],
    ])
  })

  it('supports omitted rule and normalizes classic Survival/Birth rule notation', (): void =>
  {
    const withoutRule = parseRle('x = 2, y = 2\n2o$2o!')
    expect(withoutRule.rule).toBeUndefined()
    expect(withoutRule.metadata).toEqual({ comments: [] })
    expect(withoutRule.cells).toEqual([[0, 0], [1, 0], [0, 1], [1, 1]])

    const classicRule = parseRle('x = 3, y = 1, rule = 23/36\n3o!')
    expect(classicRule.rule).toBe('B36/S23')
  })

  it('throws SyntaxError or RangeError on malformed headers, invalid tokens, or out-of-bounds cells', (): void =>
  {
    expect((): void =>
    {
      parseRle('')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('#N Only metadata\n')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('width = 3, height = 3\n3o!')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('x = 0, y = 3\n3o!')
    }).toThrow(RangeError)
    expect((): void =>
    {
      parseRle('x = 3, y = -2\n3o!')
    }).toThrow(RangeError)
    expect((): void =>
    {
      parseRle('x = 3, y = 1\n0o!')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('x = 3, y = 1\no?o!')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('x = 3, y = 1\n3o')
    }).toThrow(SyntaxError)
    expect((): void =>
    {
      parseRle('x = 2, y = 1\n3o!')
    }).toThrow(RangeError)
    expect((): void =>
    {
      parseRle('x = 3, y = 1\no$o!')
    }).toThrow(RangeError)
  })
})

describe('PatternRegistry', (): void =>
{
  it('loads all builtin patterns and supports case-insensitive lookups', (): void =>
  {
    const registry = new PatternRegistry()
    const expectedIds = Object.keys(BUILTIN_PATTERN_RLES)

    expect(registry.listIds()).toEqual(expectedIds)
    expect(registry.list().length).toBe(expectedIds.length)
    expect(registry.has('GLIDER')).toBe(true)
    expect(registry.get('missing')).toBeUndefined()
    expect(registry.getOrThrow('  Pulsar ').metadata.name).toBe('Pulsar')
  })

  it('supports empty initialization, custom registration, and validation errors', (): void =>
  {
    const emptyRegistry = new PatternRegistry(false)

    expect(emptyRegistry.listIds()).toEqual([])
    const custom = emptyRegistry.registerRle('Block', 'x = 2, y = 2\n2o$2o!')

    expect(emptyRegistry.has('block')).toBe(true)
    expect(emptyRegistry.getOrThrow('block')).toBe(custom)

    expect((): void =>
    {
      emptyRegistry.get('   ')
    }).toThrow(RangeError)
    expect((): void =>
    {
      emptyRegistry.getOrThrow('unknown')
    }).toThrow(RangeError)
  })

  it('simulates builtin RLE patterns with expected oscillator periods, gun growth, and HighLife replication', (): void =>
  {
    const registry = new PatternRegistry()

    const toadEngine = new SimulationEngine(
      new ConfigBuilder().withDimensions(10, 10).withBoundaryType('bounded').build(),
    )
    toadEngine.loadPattern(registry.getOrThrow('toad'))
    toadEngine.step()
    toadEngine.step()
    expect(toadEngine.getMetrics().status).toBe('STABILIZED')
    expect(toadEngine.getMetrics().cyclePeriod).toBe(2)

    const beaconEngine = new SimulationEngine(
      new ConfigBuilder().withDimensions(10, 10).withBoundaryType('bounded').build(),
    )
    beaconEngine.loadPattern(registry.getOrThrow('beacon'))
    beaconEngine.step()
    beaconEngine.step()
    expect(beaconEngine.getMetrics().status).toBe('STABILIZED')
    expect(beaconEngine.getMetrics().cyclePeriod).toBe(2)

    const pulsarEngine = new SimulationEngine(
      new ConfigBuilder().withDimensions(21, 21).withBoundaryType('bounded').build(),
    )
    pulsarEngine.loadPattern(registry.getOrThrow('pulsar'))
    expect(pulsarEngine.getMetrics().aliveCells).toBe(48)
    for (let i = 0; i < 3; i += 1)
    {
      pulsarEngine.step()
    }
    expect(pulsarEngine.getMetrics().status).toBe('STABILIZED')
    expect(pulsarEngine.getMetrics().cyclePeriod).toBe(3)

    const gunEngine = new SimulationEngine(
      new ConfigBuilder().withDimensions(60, 40).withBoundaryType('bounded').build(),
    )
    gunEngine.loadPattern(registry.getOrThrow('gosper-glider-gun'))
    expect(gunEngine.getMetrics().aliveCells).toBe(36)
    for (let i = 0; i < 40; i += 1)
    {
      gunEngine.step()
    }
    expect(gunEngine.getMetrics().aliveCells).toBeGreaterThan(36)

    const replicatorEngine = new SimulationEngine(
      new ConfigBuilder().withDimensions(31, 31).withBoundaryType('bounded').build(),
    )
    replicatorEngine.loadPattern(registry.getOrThrow('replicator'), { applyRule: true })
    expect(replicatorEngine.getRule().notation).toBe('B36/S23')
    expect(replicatorEngine.getMetrics().aliveCells).toBe(12)
    for (let i = 0; i < 12; i += 1)
    {
      replicatorEngine.step()
    }
    expect(replicatorEngine.getMetrics().aliveCells).toBe(24)
  })
})
