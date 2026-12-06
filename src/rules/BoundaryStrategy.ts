import type { BoundaryType, IBoundaryStrategy } from '@/types/global'

/**
 * Suma los 8 vecinos de una celda interior sin comprobar límites ni usar módulo.
 */
function countInteriorNeighbors(
    buffer: Readonly<Uint8Array>,
    x: number,
    y: number,
    width: number,
): number
{
    const midRow = y * width
    const topRow = midRow - width
    const bottomRow = midRow + width
    const leftX = x - 1
    const rightX = x + 1

    return (
        (buffer[topRow + leftX] ?? 0)
        + (buffer[topRow + x] ?? 0)
        + (buffer[topRow + rightX] ?? 0)
        + (buffer[midRow + leftX] ?? 0)
        + (buffer[midRow + rightX] ?? 0)
        + (buffer[bottomRow + leftX] ?? 0)
        + (buffer[bottomRow + x] ?? 0)
        + (buffer[bottomRow + rightX] ?? 0)
    )
}

/**
 * Estrategia de bordes toroidales donde los extremos opuestos se conectan.
 */
export class ToroidalBoundary implements IBoundaryStrategy
{
    public readonly type: BoundaryType = 'toroidal'

    /**
     * Resuelve la coordenada `(x, y)` mediante aritmética modular a su índice lineal.
     */
    public resolveIndex(x: number, y: number, width: number, height: number): number
    {
        const wrappedX = ((x % width) + width) % width
        const wrappedY = ((y % height) + height) % height

        return wrappedY * width + wrappedX
    }

    /**
     * Cuenta los 8 vecinos vivos envolviendo los bordes del tablero.
     */
    public countAliveNeighbors(
        buffer: Readonly<Uint8Array>,
        x: number,
        y: number,
        width: number,
        height: number,
    ): number
    {
        if (x > 0 && x < width - 1 && y > 0 && y < height - 1)
        {
            return countInteriorNeighbors(buffer, x, y, width)
        }

        const leftX = x === 0 ? width - 1 : x - 1
        const rightX = x === width - 1 ? 0 : x + 1
        const topRow = (y === 0 ? height - 1 : y - 1) * width
        const midRow = y * width
        const bottomRow = (y === height - 1 ? 0 : y + 1) * width

        return (
            (buffer[topRow + leftX] ?? 0)
            + (buffer[topRow + x] ?? 0)
            + (buffer[topRow + rightX] ?? 0)
            + (buffer[midRow + leftX] ?? 0)
            + (buffer[midRow + rightX] ?? 0)
            + (buffer[bottomRow + leftX] ?? 0)
            + (buffer[bottomRow + x] ?? 0)
            + (buffer[bottomRow + rightX] ?? 0)
        )
    }
}

/**
 * Estrategia de bordes acotados donde toda celda fuera del límite se considera muerta.
 */
export class BoundedBoundary implements IBoundaryStrategy
{
    public readonly type: BoundaryType = 'bounded'

    /**
     * Retorna el índice lineal si `(x, y)` está dentro del tablero o `-1` si queda fuera.
     */
    public resolveIndex(x: number, y: number, width: number, height: number): number
    {
        if (x < 0 || x >= width || y < 0 || y >= height)
        {
            return -1
        }

        return y * width + x
    }

    /**
     * Cuenta los vecinos vivos dentro de los límites del tablero.
     */
    public countAliveNeighbors(
        buffer: Readonly<Uint8Array>,
        x: number,
        y: number,
        width: number,
        height: number,
    ): number
    {
        if (x > 0 && x < width - 1 && y > 0 && y < height - 1)
        {
            return countInteriorNeighbors(buffer, x, y, width)
        }

        const minX = x > 0 ? x - 1 : 0
        const maxX = x < width - 1 ? x + 1 : width - 1
        const minY = y > 0 ? y - 1 : 0
        const maxY = y < height - 1 ? y + 1 : height - 1

        let total = 0

        for (let ny = minY; ny <= maxY; ny += 1)
        {
            const rowOffset = ny * width

            for (let nx = minX; nx <= maxX; nx += 1)
            {
                total += buffer[rowOffset + nx] ?? 0
            }
        }

        return total - (buffer[y * width + x] ?? 0)
    }
}
