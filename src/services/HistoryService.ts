import type {
  CycleDetectionResult,
  HistoryCapacity,
  IHistoryService,
} from '@/types/global'

const UINT64_MASK = 0xffffffffffffffffn

/**
 * Compara dos buffers byte a byte para confirmar igualdad exacta.
 */
const buffersEqual = (a: Readonly<Uint8Array>, b: Readonly<Uint8Array>): boolean =>
{
  for (let i = 0; i < a.length; i += 1)
  {
    if (a[i] !== b[i])
    {
      return false
    }
  }

  return true
}

/**
 * Mantiene un ring buffer pre-alocado de hashes 64-bit y snapshots para Undo y ciclos.
 */
export class HistoryService implements IHistoryService
{
  public readonly capacity: HistoryCapacity
  public readonly snapshotsEnabled: boolean

  private readonly gridSize: number
  private readonly hashes: BigUint64Array
  private readonly hasSnapshot: Uint8Array
  private readonly snapshots: readonly Uint8Array[]
  private head: number
  private count: number

  /**
   * Pre-aloca los arreglos de hashes y snapshots del ring buffer.
   */
  public constructor(
    capacity: HistoryCapacity,
    gridSize: number,
    enableSnapshots = true,
  )
  {
    if (!Number.isInteger(gridSize) || gridSize < 1)
    {
      throw new RangeError(
        `gridSize must be an integer >= 1, received: ${String(gridSize)}`,
      )
    }

    this.capacity = capacity
    this.snapshotsEnabled = enableSnapshots
    this.gridSize = gridSize
    this.hashes = new BigUint64Array(capacity)
    this.hasSnapshot = new Uint8Array(capacity)
    this.head = 0
    this.count = 0

    if (enableSnapshots && capacity > 0)
    {
      const allocated: Uint8Array[] = []

      for (let i = 0; i < capacity; i += 1)
      {
        allocated.push(new Uint8Array(gridSize))
      }

      this.snapshots = allocated
    }
    else
    {
      this.snapshots = []
    }
  }

  /**
   * Registra un estado en el historial, detecta ciclos y copia el snapshot en sitio.
   */
  public record(hash: bigint, buffer?: Readonly<Uint8Array>): CycleDetectionResult
  {
    if (this.capacity === 0)
    {
      return { detected: false }
    }

    if (this.snapshotsEnabled && buffer !== undefined && buffer.length !== this.gridSize)
    {
      throw new RangeError(
        `Snapshot buffer length ${String(buffer.length)} does not match grid size ${String(this.gridSize)}`,
      )
    }

    const normalizedHash = hash & UINT64_MASK
    let result: CycleDetectionResult = { detected: false }

    for (let offset = 1; offset <= this.count; offset += 1)
    {
      const slotIndex = (this.head - offset + this.capacity) % this.capacity

      if (this.hashes[slotIndex] !== normalizedHash)
      {
        continue
      }

      if (this.hasSnapshot[slotIndex] === 1 && buffer !== undefined)
      {
        const storedSnapshot = this.snapshots[slotIndex]

        if (storedSnapshot !== undefined && !buffersEqual(storedSnapshot, buffer))
        {
          continue
        }
      }

      result = { detected: true, period: offset }
      break
    }

    this.hashes[this.head] = normalizedHash

    if (this.snapshotsEnabled && buffer !== undefined)
    {
      const targetSlot = this.snapshots[this.head]

      if (targetSlot !== undefined)
      {
        targetSlot.set(buffer)
        this.hasSnapshot[this.head] = 1
      }
    }
    else
    {
      this.hasSnapshot[this.head] = 0
    }

    this.head = (this.head + 1) % this.capacity

    if (this.count < this.capacity)
    {
      this.count += 1
    }

    return result
  }

  /**
   * Indica si existe un snapshot anterior al actual disponible para retroceder.
   */
  public canUndo(): boolean
  {
    if (!this.snapshotsEnabled || this.count < 2)
    {
      return false
    }

    const previousIndex = (this.head - 2 + this.capacity) % this.capacity

    return this.hasSnapshot[previousIndex] === 1
  }

  /**
   * Retrocede al snapshot previo copiándolo en `targetBuffer` sin asignar memoria nueva.
   */
  public undo(targetBuffer: Uint8Array): boolean
  {
    if (targetBuffer.length !== this.gridSize)
    {
      throw new RangeError(
        `Target buffer length ${String(targetBuffer.length)} does not match grid size ${String(this.gridSize)}`,
      )
    }

    if (!this.canUndo())
    {
      return false
    }

    this.head = (this.head - 1 + this.capacity) % this.capacity
    this.count -= 1

    const restoredIndex = (this.head - 1 + this.capacity) % this.capacity
    const restoredSlot = this.snapshots[restoredIndex]

    if (restoredSlot === undefined)
    {
      return false
    }

    targetBuffer.set(restoredSlot)

    return true
  }

  /**
   * Limpia los punteros del ring buffer conservando los buffers pre-alocados.
   */
  public clear(): void
  {
    this.head = 0
    this.count = 0
    this.hasSnapshot.fill(0)
  }
}
