<template>
  <svg
      class="building-preview"
      :viewBox="preview.viewBox"
      role="img"
      :aria-label="type.name"
  >
    <polygon :points="preview.base" fill="rgba(59, 42, 23, 0.3)" />
    <polygon :points="preview.left" :fill="type.color" stroke="#3b2a17" stroke-width="1.5" style="filter: brightness(0.8)" />
    <polygon :points="preview.right" :fill="type.color" stroke="#3b2a17" stroke-width="1.5" style="filter: brightness(0.65)" />
    <polygon :points="preview.roof" :fill="type.color" stroke="#3b2a17" stroke-width="1.5" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { worldToScreen } from '@/game/map.js'

// Мини-модель здания для панели редактора: те же изометрические грани, что и в игре,
// но без флага, здоровья и обработчиков выбора.
const props = defineProps({
  type: { type: Object, required: true },
  gridSize: { type: Number, required: true },
})

const PADDING = 6

const preview = computed(() => {
  const { size, height } = props.type
  const half = size / 2
  const corner = (dx, dy) => worldToScreen(dx, dy, props.gridSize)
  const north = corner(-half, -half)
  const east = corner(half, -half)
  const south = corner(half, half)
  const west = corner(-half, half)
  const up = point => ({ x: point.x, y: point.y - height })
  const points = list => list.map(point => `${point.x},${point.y}`).join(' ')

  const all = [north, east, south, west].flatMap(point => [point, up(point)])
  const minX = Math.min(...all.map(point => point.x)) - PADDING
  const maxX = Math.max(...all.map(point => point.x)) + PADDING
  const minY = Math.min(...all.map(point => point.y)) - PADDING
  const maxY = Math.max(...all.map(point => point.y)) + PADDING

  return {
    base: points([north, east, south, west]),
    left: points([west, south, up(south), up(west)]),
    right: points([south, east, up(east), up(south)]),
    roof: points([up(north), up(east), up(south), up(west)]),
    viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}`,
  }
})
</script>

<style scoped>
.building-preview {
  display: block;
  width: 72px;
  height: 52px;
  overflow: visible;
}
</style>
