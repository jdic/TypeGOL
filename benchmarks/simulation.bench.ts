import type { BoundaryType, Coordinate, RuleNotation } from '@/types/global'
import { SimulationEngine } from '@/core/SimulationEngine'
import { ConfigBuilder } from '@/config/ConfigBuilder'

const NANOSECONDS_PER_MILLISECOND = 1_000_000
const NANOSECONDS_PER_SECOND = 1_000_000_000
const CELLS_PER_MILLION = 1_000_000
const WARMUP_GENERATIONS = 10
const PRNG_MULTIPLIER = 1664525
const PRNG_INCREMENT = 1013904223
const PRNG_MODULUS = 0x1_0000_0000
const INITIAL_SEED = 0x5eed1234
const DEFAULT_DENSITY = 0.28

type BenchmarkScenario = {
  readonly name: string
  readonly width: number
  readonly height: number
  readonly boundary: BoundaryType
  readonly rule: RuleNotation
  readonly historyCapacity: number
  readonly snapshots: boolean
  readonly generations: number
}

type BenchmarkResult = {
  readonly name: string
  readonly generations: number
  readonly totalMs: number
  readonly msPerGeneration: number
  readonly generationsPerSecond: number
  readonly millionCellsPerSecond: number
}

const SCENARIOS: readonly BenchmarkScenario[] = [
  {
    name: '100x100 Toroidal B3/S23 (no history)',
    width: 100,
    height: 100,
    boundary: 'toroidal',
    rule: 'B3/S23',
    historyCapacity: 0,
    snapshots: false,
    generations: 200,
  },
  {
    name: '100x100 Bounded B3/S23 (no history)',
    width: 100,
    height: 100,
    boundary: 'bounded',
    rule: 'B3/S23',
    historyCapacity: 0,
    snapshots: false,
    generations: 200,
  },
  {
    name: '100x100 Toroidal B3/S23 (history + 128 snapshots)',
    width: 100,
    height: 100,
    boundary: 'toroidal',
    rule: 'B3/S23',
    historyCapacity: 128,
    snapshots: true,
    generations: 200,
  },
  {
    name: '256x256 Toroidal B36/S23 (no history)',
    width: 256,
    height: 256,
    boundary: 'toroidal',
    rule: 'B36/S23',
    historyCapacity: 0,
    snapshots: false,
    generations: 50,
  },
]

/**
 * Genera una distribución inicial determinista de celdas vivas usando un LCG de 32 bits.
 */
const generateSeededCoordinates = (
  width: number,
  height: number,
  density: number,
): readonly Coordinate[] =>
{
  const coordinates: Coordinate[] = []
  let state = INITIAL_SEED

  for (let y = 0; y < height; y += 1)
  {
    for (let x = 0; x < width; x += 1)
    {
      state = (state * PRNG_MULTIPLIER + PRNG_INCREMENT) % PRNG_MODULUS

      if (state / PRNG_MODULUS < density)
      {
        coordinates.push([x, y])
      }
    }
  }

  return coordinates
}

/**
 * Ejecuta calentamiento y medición de rendimiento para un escenario dado.
 */
const runScenario = (scenario: BenchmarkScenario): BenchmarkResult =>
{
  const config = new ConfigBuilder()
    .withDimensions(scenario.width, scenario.height)
    .withBoundaryType(scenario.boundary)
    .withRuleNotation(scenario.rule)
    .withHistoryCapacity(scenario.historyCapacity)
    .withSnapshots(scenario.snapshots)
    .build()

  const engine = new SimulationEngine(config)
  const seed = generateSeededCoordinates(
    scenario.width,
    scenario.height,
    DEFAULT_DENSITY,
  )
  engine.loadCoordinates(seed)

  for (let i = 0; i < WARMUP_GENERATIONS; i += 1)
  {
    engine.step()
  }

  const startNs = Bun.nanoseconds()

  for (let i = 0; i < scenario.generations; i += 1)
  {
    engine.step()
  }

  const elapsedNs = Bun.nanoseconds() - startNs
  const totalMs = elapsedNs / NANOSECONDS_PER_MILLISECOND
  const msPerGeneration = totalMs / scenario.generations
  const elapsedSeconds = elapsedNs / NANOSECONDS_PER_SECOND
  const generationsPerSecond = scenario.generations / elapsedSeconds
  const totalCells = scenario.width * scenario.height * scenario.generations
  const millionCellsPerSecond = totalCells / CELLS_PER_MILLION / elapsedSeconds

  return {
    name: scenario.name,
    generations: scenario.generations,
    totalMs,
    msPerGeneration,
    generationsPerSecond,
    millionCellsPerSecond,
  }
}

/**
 * Ejecuta toda la suite de benchmarks e imprime los resultados formateados.
 */
const main = (): void =>
{
  console.log('Simulation Engine Throughput Benchmarks\n')

  for (const scenario of SCENARIOS)
  {
    const result = runScenario(scenario)
    console.log(
      [
        result.name,
        `  generations: ${String(result.generations)}`,
        `  total:       ${result.totalMs.toFixed(2)} ms`,
        `  per step:    ${result.msPerGeneration.toFixed(3)} ms/gen`,
        `  throughput:  ${result.generationsPerSecond.toFixed(1)} gen/s`,
        `  cell rate:   ${result.millionCellsPerSecond.toFixed(2)} Mcells/s`,
        '',
      ].join('\n'),
    )
  }
}

main()
