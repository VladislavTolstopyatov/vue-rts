import { describe, expect, it } from 'vitest'
import { screenToWorld, worldToScreen } from '../map.js'

describe('map projection', () => {
  it('round-trips world coordinates through the screen', () => {
    const gridSize = 40
    const world = { x: 300, y: -120 }
    const screen = worldToScreen(world.x, world.y, gridSize)
    const restored = screenToWorld(screen.x, screen.y, gridSize)

    expect(restored.x).toBeCloseTo(world.x)
    expect(restored.y).toBeCloseTo(world.y)
  })
})
