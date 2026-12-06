import {
    createGenerationCount,
    createHistoryCapacity,
    createTicksPerSecond,
    createGridHeight,
    createGridWidth,
} from '@/types/global'
import {
    assertCoordinateWithinBounds,
    isCoordinateWithinBounds,
    toLinearIndex,
} from '@/utils/CoordinateValidator'
import { describe, expect, it } from 'bun:test'
import { Grid } from '@/core/Grid'

describe('Branded type factories', (): void =>
{
    it('creates valid branded values within domain bounds', (): void =>
    {
        expect(Number(createGridWidth(1))).toBe(1)
        expect(Number(createGridWidth(64))).toBe(64)
        expect(Number(createGridHeight(32))).toBe(32)
        expect(Number(createGenerationCount(0))).toBe(0)
        expect(Number(createGenerationCount(42))).toBe(42)
        expect(Number(createTicksPerSecond(12.5))).toBe(12.5)
        expect(Number(createHistoryCapacity(0))).toBe(0)
        expect(Number(createHistoryCapacity(100))).toBe(100)
    })

    it('rejects invalid GridWidth and GridHeight values', (): void =>
    {
        expect((): void =>
        {
            createGridWidth(0)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createGridWidth(-5)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createGridWidth(3.5)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createGridHeight(0)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createGridHeight(Number.NaN)
        }).toThrow(RangeError)
    })

    it('rejects invalid GenerationCount, TicksPerSecond, and HistoryCapacity values', (): void =>
    {
        expect((): void =>
        {
            createGenerationCount(-1)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createGenerationCount(1.2)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createTicksPerSecond(0)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createTicksPerSecond(-10)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createTicksPerSecond(Number.POSITIVE_INFINITY)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createHistoryCapacity(-1)
        }).toThrow(RangeError)
        expect((): void =>
        {
            createHistoryCapacity(2.5)
        }).toThrow(RangeError)
    })
})

describe('CoordinateValidator', (): void =>
{
    it('validates coordinates inside grid corners and edges', (): void =>
    {
        expect(isCoordinateWithinBounds(0, 0, 5, 4)).toBe(true)
        expect(isCoordinateWithinBounds(4, 3, 5, 4)).toBe(true)
        expect(isCoordinateWithinBounds(-1, 0, 5, 4)).toBe(false)
        expect(isCoordinateWithinBounds(0, -1, 5, 4)).toBe(false)
        expect(isCoordinateWithinBounds(5, 0, 5, 4)).toBe(false)
        expect(isCoordinateWithinBounds(0, 4, 5, 4)).toBe(false)
        expect(isCoordinateWithinBounds(1.5, 2, 5, 4)).toBe(false)
        expect(isCoordinateWithinBounds(1, Number.NaN, 5, 4)).toBe(false)
    })

    it('computes row-major linear index and throws on out-of-bounds coordinates', (): void =>
    {
        expect(toLinearIndex(0, 0, 5, 4)).toBe(0)
        expect(toLinearIndex(4, 0, 5, 4)).toBe(4)
        expect(toLinearIndex(2, 3, 5, 4)).toBe(17)

        expect((): void =>
        {
            assertCoordinateWithinBounds(5, 3, 5, 4)
        }).toThrow(RangeError)
        expect((): void =>
        {
            toLinearIndex(-1, 2, 5, 4)
        }).toThrow(RangeError)
    })
})

describe('Grid double buffering', (): void =>
{
    it('initializes all cells to 0 with expected dimensions and size', (): void =>
    {
        const grid = new Grid(createGridWidth(4), createGridHeight(3))

        expect(Number(grid.width)).toBe(4)
        expect(Number(grid.height)).toBe(3)
        expect(grid.size).toBe(12)
        expect(grid.getRawBuffer().length).toBe(12)
        expect(grid.countAliveCells()).toBe(0)
        expect(grid.getCell(2, 1)).toBe(0)
    })

    it('reads and writes cells on the current buffer and enforces bounds', (): void =>
    {
        const grid = new Grid(createGridWidth(4), createGridHeight(3))

        grid.setCell(1, 2, 1)
        grid.setCell(3, 0, 1)

        expect(grid.getCell(1, 2)).toBe(1)
        expect(grid.getCell(3, 0)).toBe(1)
        expect(grid.countAliveCells()).toBe(2)

        expect((): void =>
        {
            grid.getCell(4, 0)
        }).toThrow(RangeError)
        expect((): void =>
        {
            grid.setCell(0, 3, 1)
        }).toThrow(RangeError)
    })

    it('isolates nextBuffer writes until swapBuffers and reuses the same two buffers', (): void =>
    {
        const grid = new Grid(createGridWidth(3), createGridHeight(3))
        const firstBufferRef = grid.getRawBuffer()

        grid.setCell(0, 0, 1)
        grid.setNextCell(2, 2, 1)

        expect(grid.getCell(0, 0)).toBe(1)
        expect(grid.getCell(2, 2)).toBe(0)
        expect(grid.countAliveCells()).toBe(1)

        grid.swapBuffers()
        const secondBufferRef = grid.getRawBuffer()

        expect(secondBufferRef).not.toBe(firstBufferRef)
        expect(grid.getCell(2, 2)).toBe(1)
        expect(grid.getCell(0, 0)).toBe(0)
        expect(grid.countAliveCells()).toBe(1)

        grid.swapBuffers()

        expect(grid.getRawBuffer()).toBe(firstBufferRef)
        expect(grid.getCell(0, 0)).toBe(1)
    })

    it('clears both current and next buffers', (): void =>
    {
        const grid = new Grid(createGridWidth(3), createGridHeight(3))

        grid.setCell(1, 1, 1)
        grid.setNextCell(0, 2, 1)
        grid.clear()

        expect(grid.countAliveCells()).toBe(0)
        grid.swapBuffers()
        expect(grid.countAliveCells()).toBe(0)
    })

    it('loads external snapshots defensively and rejects mismatched lengths', (): void =>
    {
        const grid = new Grid(createGridWidth(2), createGridHeight(2))
        const snapshot = new Uint8Array([1, 0, 0, 1])

        grid.setNextCell(1, 0, 1)
        grid.loadFromBuffer(snapshot)
        snapshot[0] = 0

        expect(grid.getCell(0, 0)).toBe(1)
        expect(grid.getCell(1, 1)).toBe(1)
        expect(grid.countAliveCells()).toBe(2)

        grid.swapBuffers()
        expect(grid.countAliveCells()).toBe(0)

        expect((): void =>
        {
            grid.loadFromBuffer(new Uint8Array(3))
        }).toThrow(RangeError)
    })
})
