import { BoundedBoundary, ToroidalBoundary } from '@/rules/BoundaryStrategy'
import type { IBoundaryStrategy } from '@/types/global'
import { describe, expect, it } from 'bun:test'

/**
 * Construye un `Uint8Array` a partir de filas ASCII (`'#'` = viva, `'.'` = muerta).
 */
function createBuffer(rows: readonly string[]): Uint8Array
{
    const width = rows[0]?.length ?? 0
    const buffer = new Uint8Array(rows.length * width)

    for (let y = 0; y < rows.length; y += 1)
    {
        const row = rows[y] ?? ''

        for (let x = 0; x < width; x += 1)
        {
            buffer[y * width + x] = row[x] === '#' ? 1 : 0
        }
    }

    return buffer
}

/**
 * Referencia de conteo usando `resolveIndex` para validar consistencia.
 */
function countNeighborsByResolveIndex(
    boundary: IBoundaryStrategy,
    buffer: Readonly<Uint8Array>,
    x: number,
    y: number,
    width: number,
    height: number,
): number
{
    let total = 0

    for (let dy = -1; dy <= 1; dy += 1)
    {
        for (let dx = -1; dx <= 1; dx += 1)
        {
            if (dx === 0 && dy === 0)
            {
                continue
            }

            const idx = boundary.resolveIndex(x + dx, y + dy, width, height)

            if (idx >= 0)
            {
                total += buffer[idx] ?? 0
            }
        }
    }

    return total
}

describe('ToroidalBoundary', (): void =>
{
    const boundary = new ToroidalBoundary()

    it('exposes toroidal boundary type', (): void =>
    {
        expect(boundary.type).toBe('toroidal')
    })

    it('wraps negative, overflow, and multi-wrap coordinates via resolveIndex', (): void =>
    {
        expect(boundary.resolveIndex(0, 0, 5, 4)).toBe(0)
        expect(boundary.resolveIndex(-1, 0, 5, 4)).toBe(4)
        expect(boundary.resolveIndex(0, -1, 5, 4)).toBe(15)
        expect(boundary.resolveIndex(-1, -1, 5, 4)).toBe(19)
        expect(boundary.resolveIndex(5, 4, 5, 4)).toBe(0)
        expect(boundary.resolveIndex(-6, 9, 5, 4)).toBe(9)
    })

    it('counts neighbors across opposite edges, corners, and interior cells', (): void =>
    {
        const buffer = createBuffer([
            '.#.#',
            '....',
            '.##.',
            '#..#',
        ])

        expect(boundary.countAliveNeighbors(buffer, 0, 0, 4, 4)).toBe(4)
        expect(boundary.countAliveNeighbors(buffer, 3, 3, 4, 4)).toBe(3)
        expect(boundary.countAliveNeighbors(buffer, 1, 1, 4, 4)).toBe(3)
    })

    it('handles 1x1 and 2x2 grids consistently', (): void =>
    {
        const singleAlive = new Uint8Array([1])
        const singleDead = new Uint8Array([0])
        const twoByTwo = createBuffer([
            '#.',
            '.#',
        ])

        expect(boundary.countAliveNeighbors(singleAlive, 0, 0, 1, 1)).toBe(8)
        expect(boundary.countAliveNeighbors(singleDead, 0, 0, 1, 1)).toBe(0)
        expect(boundary.countAliveNeighbors(twoByTwo, 0, 0, 2, 2)).toBe(4)
        expect(boundary.countAliveNeighbors(twoByTwo, 1, 0, 2, 2)).toBe(4)
    })

    it('matches resolveIndex reference across every cell of a 5x4 grid', (): void =>
    {
        const width = 5
        const height = 4
        const buffer = createBuffer([
            '#.#.#',
            '.##..',
            '#..##',
            '.#.#.',
        ])

        for (let y = 0; y < height; y += 1)
        {
            for (let x = 0; x < width; x += 1)
            {
                const actual = boundary.countAliveNeighbors(buffer, x, y, width, height)
                const expected = countNeighborsByResolveIndex(boundary, buffer, x, y, width, height)

                expect(actual).toBe(expected)
            }
        }
    })
})

describe('BoundedBoundary', (): void =>
{
    const boundary = new BoundedBoundary()

    it('exposes bounded boundary type', (): void =>
    {
        expect(boundary.type).toBe('bounded')
    })

    it('returns linear index inside bounds and -1 outside any edge', (): void =>
    {
        expect(boundary.resolveIndex(0, 0, 5, 4)).toBe(0)
        expect(boundary.resolveIndex(4, 3, 5, 4)).toBe(19)
        expect(boundary.resolveIndex(-1, 0, 5, 4)).toBe(-1)
        expect(boundary.resolveIndex(5, 0, 5, 4)).toBe(-1)
        expect(boundary.resolveIndex(0, -1, 5, 4)).toBe(-1)
        expect(boundary.resolveIndex(0, 4, 5, 4)).toBe(-1)
    })

    it('treats out-of-bounds neighbors as dead and excludes the center cell', (): void =>
    {
        const buffer = createBuffer([
            '##.#',
            '#...',
            '.##.',
            '#..#',
        ])

        expect(boundary.countAliveNeighbors(buffer, 0, 0, 4, 4)).toBe(2)
        expect(boundary.countAliveNeighbors(buffer, 3, 3, 4, 4)).toBe(1)
        expect(boundary.countAliveNeighbors(buffer, 1, 1, 4, 4)).toBe(5)
    })

    it('handles 1x1 grid correctly', (): void =>
    {
        expect(boundary.countAliveNeighbors(new Uint8Array([1]), 0, 0, 1, 1)).toBe(0)
        expect(boundary.countAliveNeighbors(new Uint8Array([0]), 0, 0, 1, 1)).toBe(0)
    })

    it('matches resolveIndex reference across every cell of a 5x4 grid', (): void =>
    {
        const width = 5
        const height = 4
        const buffer = createBuffer([
            '#.#.#',
            '.##..',
            '#..##',
            '.#.#.',
        ])

        for (let y = 0; y < height; y += 1)
        {
            for (let x = 0; x < width; x += 1)
            {
                const actual = boundary.countAliveNeighbors(buffer, x, y, width, height)
                const expected = countNeighborsByResolveIndex(boundary, buffer, x, y, width, height)

                expect(actual).toBe(expected)
            }
        }
    })
})
