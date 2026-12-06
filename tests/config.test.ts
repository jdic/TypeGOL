import {
  DEFAULT_CONFIG_VALUES,
  createDefaultConfig,
  SIMULATION_LIMITS,
} from '@/config/defaults'
import { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
import { ConfigBuilder } from '@/config/ConfigBuilder'
import { HighLifeRule } from '@/rules/HighLifeRule'
import { describe, expect, it } from 'bun:test'

describe('defaults', (): void =>
{
  it('creates a frozen default configuration matching DEFAULT_CONFIG_VALUES', (): void =>
  {
    const config = createDefaultConfig()

    expect(Object.isFrozen(config)).toBe(true)
    expect(Number(config.width)).toBe(DEFAULT_CONFIG_VALUES.width)
    expect(Number(config.height)).toBe(DEFAULT_CONFIG_VALUES.height)
    expect(config.rule.notation).toBe(DEFAULT_CONFIG_VALUES.ruleNotation)
    expect(config.boundary.type).toBe(DEFAULT_CONFIG_VALUES.boundaryType)
    expect(Number(config.ticksPerSecond)).toBe(DEFAULT_CONFIG_VALUES.ticksPerSecond)
    expect(Number(config.historyCapacity)).toBe(DEFAULT_CONFIG_VALUES.historyCapacity)
    expect(config.enableSnapshots).toBe(DEFAULT_CONFIG_VALUES.enableSnapshots)
  })
})

describe('ConfigBuilder', (): void =>
{
  it('builds a frozen configuration with defaults when no overrides are given', (): void =>
  {
    const config = new ConfigBuilder().build()

    expect(Object.isFrozen(config)).toBe(true)
    expect(Number(config.width)).toBe(DEFAULT_CONFIG_VALUES.width)
    expect(Number(config.height)).toBe(DEFAULT_CONFIG_VALUES.height)
    expect(config.rule.notation).toBe('B3/S23')
    expect(config.boundary.type).toBe('toroidal')
  })

  it('supports fluent chaining across all setters', (): void =>
  {
    const highLife = new HighLifeRule()
    const bounded = new BoundedBoundary()

    const config = new ConfigBuilder()
      .withDimensions(120, 45)
      .withRule(highLife)
      .withBoundary(bounded)
      .withTicksPerSecond(30)
      .withHistoryCapacity(512)
      .withSnapshots(false)
      .build()

    expect(Number(config.width)).toBe(120)
    expect(Number(config.height)).toBe(45)
    expect(config.rule).toBe(highLife)
    expect(config.boundary).toBe(bounded)
    expect(Number(config.ticksPerSecond)).toBe(30)
    expect(Number(config.historyCapacity)).toBe(512)
    expect(config.enableSnapshots).toBe(false)
  })

  it('supports rule notation parsing and boundary type selection', (): void =>
  {
    const boundedConfig = new ConfigBuilder()
      .withRuleNotation('b36/s23')
      .withBoundaryType('bounded')
      .build()

    expect(boundedConfig.rule.notation).toBe('B36/S23')
    expect(boundedConfig.boundary).toBeInstanceOf(BoundedBoundary)

    const toroidalConfig = ConfigBuilder.from(boundedConfig)
      .withBoundaryType('toroidal')
      .build()

    expect(toroidalConfig.rule.notation).toBe('B36/S23')
    expect(toroidalConfig.boundary).toBeInstanceOf(ToroidalBoundary)
  })

  it('clones an existing configuration with ConfigBuilder.from without mutating the source', (): void =>
  {
    const base = createDefaultConfig()
    const customized = ConfigBuilder.from(base)
      .withWidth(80)
      .withHeight(40)
      .build()

    expect(Number(base.width)).toBe(DEFAULT_CONFIG_VALUES.width)
    expect(Number(base.height)).toBe(DEFAULT_CONFIG_VALUES.height)
    expect(Number(customized.width)).toBe(80)
    expect(Number(customized.height)).toBe(40)
    expect(customized.rule).toBe(base.rule)
  })

  it('rejects out-of-range dimensions, ticks per second, history capacity, and invalid rule notations', (): void =>
  {
    const builder = new ConfigBuilder()

    expect((): void =>
    {
      builder.withWidth(0)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withWidth(SIMULATION_LIMITS.maxGridWidth + 1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withWidth(10.5)
    }).toThrow(RangeError)

    expect((): void =>
    {
      builder.withHeight(0)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withHeight(SIMULATION_LIMITS.maxGridHeight + 1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withHeight(Number.NaN)
    }).toThrow(RangeError)

    expect((): void =>
    {
      builder.withTicksPerSecond(0.1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withTicksPerSecond(SIMULATION_LIMITS.maxTicksPerSecond + 1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withTicksPerSecond(Number.NaN)
    }).toThrow(RangeError)

    expect((): void =>
    {
      builder.withHistoryCapacity(-1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withHistoryCapacity(SIMULATION_LIMITS.maxHistoryCapacity + 1)
    }).toThrow(RangeError)
    expect((): void =>
    {
      builder.withHistoryCapacity(2.5)
    }).toThrow(RangeError)

    expect((): void =>
    {
      builder.withRuleNotation('invalid')
    }).toThrow(SyntaxError)
  })
})
