<template>
  <g
      class="game-resource"
      :data-element-id="resource.id"
      role="button"
      :aria-label="resource.type.name"
      :aria-pressed="selected"
      tabindex="0"
      @click.stop="emit('select', $event)"
      @keydown.enter.stop.prevent="emit('select')"
      @keydown.space.stop.prevent="emit('select')"
  >
    <polygon :points="faces.left" :fill="resource.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" style="filter: brightness(0.8)" />
    <polygon :points="faces.right" :fill="resource.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" style="filter: brightness(0.65)" />
    <polygon :points="faces.roof" :fill="resource.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" />
    <text
        :x="faces.top.x"
        :y="faces.top.y - 8"
        fill="#f0f4e7"
        font-size="13"
        text-anchor="middle"
        style="paint-order: stroke; stroke: #1b2719; stroke-width: 3px; pointer-events: none"
    >
      {{ resource.amount }}
    </text>
  </g>
</template>

<script setup>
import { computed } from 'vue'
import { worldToScreen } from '@/game/map.js'

const props = defineProps({
  resource: { type: Object, required: true },
  gridSize: { type: Number, required: true },
  selected: { type: Boolean, default: false },
})
const emit = defineEmits(['select'])

const stroke = computed(() => props.selected ? '#ffe08a' : '#3b2a17')

// Квадратное основание в мире → ромб на экране; стены поднимаются на высоту объекта
const faces = computed(() => {
  const { x, y, type } = props.resource
  const half = type.size / 2
  const corner = (dx, dy) => worldToScreen(x + dx, y + dy, props.gridSize)
  const north = corner(-half, -half)
  const east = corner(half, -half)
  const south = corner(half, half)
  const west = corner(-half, half)
  const up = (point) => ({ x: point.x, y: point.y - type.height })
  const toPoints = (points) => points.map(point => `${point.x},${point.y}`).join(' ')

  return {
    top: up(worldToScreen(x, y, props.gridSize)),
    left: toPoints([west, south, up(south), up(west)]),
    right: toPoints([south, east, up(east), up(south)]),
    roof: toPoints([up(north), up(east), up(south), up(west)]),
  }
})
</script>

<style scoped lang="scss">
.game-resource {
  cursor: pointer;

  &:focus:not(:focus-visible) {
    outline: none;
  }
}
</style>
