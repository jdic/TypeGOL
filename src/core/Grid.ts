import type { CellState, GridHeight, GridWidth, IGrid } from '@/types/global'
import { toLinearIndex } from '@/utils/CoordinateValidator'

/**
 * Tablero con Uint8Array y Double Buffering.
 */
export class Grid implements IGrid
{
    public readonly width: GridWidth
    public readonly height: GridHeight
    public readonly size: number

    private currentBuffer: Uint8Array
    private nextBuffer: Uint8Array

    /**
     * Pre-aloca ambos buffers planos del tablero para evitar asignaciones en caliente.
     */
    public constructor(width: GridWidth, height: GridHeight)
    {
        this.width = width
        this.height = height
        this.size = width * height
        this.currentBuffer = new Uint8Array(this.size)
        this.nextBuffer = new Uint8Array(this.size)
    }

    /**
     * Obtiene el estado de la celda en `(x, y)` desde el buffer actual.
     */
    public getCell(x: number, y: number): CellState
    {
        const index = toLinearIndex(x, y, this.width, this.height)

        return (this.currentBuffer[index] ?? 0) === 1 ? 1 : 0
    }

    /**
     * Escribe el estado de la celda en `(x, y)` directamente sobre el buffer actual.
     */
    public setCell(x: number, y: number, state: CellState): void
    {
        const index = toLinearIndex(x, y, this.width, this.height)
        this.currentBuffer[index] = state
    }

    /**
     * Escribe el estado calculado de la celda en `(x, y)` sobre el buffer siguiente.
     */
    public setNextCell(x: number, y: number, state: CellState): void
    {
        const index = toLinearIndex(x, y, this.width, this.height)
        this.nextBuffer[index] = state
    }

    /**
     * Intercambia los punteros de ambos buffers en O(1) sin asignar memoria nueva.
     */
    public swapBuffers(): void
    {
        const previousBuffer = this.currentBuffer
        this.currentBuffer = this.nextBuffer
        this.nextBuffer = previousBuffer
    }

    /**
     * Reinicia todas las celdas de ambos buffers a estado muerto (`0`).
     */
    public clear(): void
    {
        this.currentBuffer.fill(0)
        this.nextBuffer.fill(0)
    }

    /**
     * Expone una vista de solo lectura al buffer actual para hashing y renderizado.
     */
    public getRawBuffer(): Readonly<Uint8Array>
    {
        return this.currentBuffer
    }

    /**
     * Cuenta el total de celdas vivas en el buffer actual sin allocaciones.
     */
    public countAliveCells(): number
    {
        let alive = 0

        for (let i = 0; i < this.size; i += 1)
        {
            alive += this.currentBuffer[i] ?? 0
        }

        return alive
    }

    /**
     * Copia un snapshot externo en el buffer actual y limpia el buffer siguiente.
     */
    public loadFromBuffer(source: Readonly<Uint8Array>): void
    {
        if (source.length !== this.size)
        {
            throw new RangeError(
                `Source buffer length ${String(source.length)} does not match grid size ${String(this.size)}`,
            )
        }

        this.currentBuffer.set(source)
        this.nextBuffer.fill(0)
    }
}
