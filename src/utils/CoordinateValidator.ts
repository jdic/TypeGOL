/**
 * Verifica si una coordenada entera `(x, y)` se encuentra dentro de los límites `[0, width) x [0, height)`.
 */
export function isCoordinateWithinBounds(
    x: number,
    y: number,
    width: number,
    height: number,
): boolean
{
    if (!Number.isInteger(x) || !Number.isInteger(y))
    {
        return false
    }

    return x >= 0 && x < width && y >= 0 && y < height
}

/**
 * Valida que la coordenada `(x, y)` pertenezca a los límites del tablero o lanza `RangeError`.
 */
export function assertCoordinateWithinBounds(
    x: number,
    y: number,
    width: number,
    height: number,
): void
{
    if (!isCoordinateWithinBounds(x, y, width, height))
    {
        throw new RangeError(
            `Coordinate (${String(x)}, ${String(y)}) is out of bounds for grid ${String(width)}x${String(height)}`,
        )
    }
}

/**
 * Convierte una coordenada validada `(x, y)` en su índice lineal `y * width + x`.
 */
export function toLinearIndex(
    x: number,
    y: number,
    width: number,
    height: number,
): number
{
    assertCoordinateWithinBounds(x, y, width, height)

    return y * width + x
}
