import { describe, expect, it } from 'vitest'
import { TERRAIN_CODES, TERRAIN_TYPES, createTerrain, decodeTerrain, encodeTerrain } from '../terrain.js'

describe('terrain encoding', () => {
  it('round-trips terrain cells through the string format', () => {
    const terrain = createTerrain(3, 2)
    terrain.cells[1] = TERRAIN_CODES[TERRAIN_TYPES.WATER]

    const restored = decodeTerrain(encodeTerrain(terrain), terrain.cols, terrain.rows)

    expect(restored).toEqual(terrain)
  })
})
