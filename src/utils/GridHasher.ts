import type { IReadonlyGrid } from '@/types/global'

const FNV_OFFSET_BASIS_64 = 0xcbf29ce484222325n
const FNV_PRIME_64 = 0x100000001b3n
const UINT64_MASK = 0xffffffffffffffffn

/**
 * Calcula un hash FNV-1a de 64 bits sobre un buffer binario.
 */
export const hashGridBuffer = (buffer: Readonly<Uint8Array>): bigint =>
{
  let hash = FNV_OFFSET_BASIS_64

  for (const byte of buffer)
  {
    hash ^= BigInt(byte)
    hash = (hash * FNV_PRIME_64) & UINT64_MASK
  }

  return hash
}

/**
 * Calcula el hash FNV-1a de 64 bits del buffer actual del tablero.
 */
export const hashGrid = (grid: IReadonlyGrid): bigint =>
{
  return hashGridBuffer(grid.getRawBuffer())
}
