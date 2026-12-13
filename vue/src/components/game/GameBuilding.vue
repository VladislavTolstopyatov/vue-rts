<template>
  <g
      class="game-building"
      :data-element-id="building.remembered ? null : building.id"
      :opacity="building.remembered ? 0.55 : 1"
      :pointer-events="building.remembered ? 'none' : null"
      role="button"
      :aria-label="building.type.name"
      :aria-pressed="selected"
      :tabindex="building.remembered ? -1 : 0"
      @click.stop="emit('select', $event)"
      @keydown.enter.stop.prevent="emit('select')"
      @keydown.space.stop.prevent="emit('select')"
  >
    <!-- Стены -->
    <polygon :points="faces.left" :fill="building.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" style="filter: brightness(0.8)" />
    <polygon :points="faces.right" :fill="building.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" style="filter: brightness(0.65)" />

    <!-- Крыша: шатёр, зубцы или навес рынка -->
    <template v-if="model.roofKind === 'pyramid'">
      <polygon :points="model.roofBackLeft" :fill="building.type.color" :stroke="stroke" stroke-width="1" style="filter: brightness(0.85)" />
      <polygon :points="model.roofBackRight" :fill="building.type.color" :stroke="stroke" stroke-width="1" style="filter: brightness(0.7)" />
      <polygon :points="model.roofFrontLeft" :fill="building.type.color" :stroke="stroke" stroke-width="1" style="filter: brightness(1.1)" />
      <polygon :points="model.roofFrontRight" :fill="building.type.color" :stroke="stroke" stroke-width="1" style="filter: brightness(0.95)" />
    </template>
    <template v-else>
      <polygon :points="model.roof" :fill="building.type.color" :stroke="stroke" :stroke-width="selected ? 2 : 1" style="filter: brightness(1.08)" />
      <polygon
          v-for="(merlon, index) in model.merlons"
          :key="index"
          :points="merlon"
          :fill="building.type.color"
          :stroke="stroke"
          stroke-width="0.8"
          style="filter: brightness(1.15)"
      />
    </template>

    <!-- Полосатый навес рынка -->
    <template v-if="model.roofKind === 'awning'">
      <polygon :points="model.awningLeft" fill="#f4e3c1" :stroke="stroke" stroke-width="0.8" />
      <polygon :points="model.awningRight" fill="#d6453a" :stroke="stroke" stroke-width="0.8" />
    </template>

    <!-- Дверь и окно -->
    <polygon :points="model.door" fill="#2c2114" stroke="#1d160d" stroke-width="0.6" />
    <polygon :points="model.window" fill="#ffe08a" stroke="#2c2114" stroke-width="0.6" opacity="0.9" />
    <polygon v-if="model.arrowSlit" :points="model.arrowSlit" fill="#2c2114" />

    <!-- Флаг на крыше -->
    <line :x1="model.flagPole.x" :y1="model.flagPole.y1" :x2="model.flagPole.x" :y2="model.flagPole.y2" stroke="#3b2a17" stroke-width="2" />
    <polygon :points="model.flag" :fill="groupColor" stroke="#3b2a17" stroke-width="1" />

    <text v-if="building.type.tradesResources" :x="faces.top.x" :y="faces.top.y + 13" text-anchor="middle" fill="#fff1c4" font-size="12" pointer-events="none">Рынок</text>

    <g :transform="`translate(${faces.top.x} ${faces.top.y})`">
      <HealthBar v-if="!building.remembered" :health="building.health" :max-health="building.type.maxHealth" :y="model.healthY" :width="48" />
    </g>
  </g>
</template>

<script setup>
import { computed } from 'vue'
import { worldToScreen } from '@/game/map.js'
import { getGroupColor, getTypeKey } from '@/game/objects.js'
import HealthBar from '@/components/game/HealthBar.vue'

const props = defineProps({
  building: { type: Object, required: true },
  gridSize: { type: Number, required: true },
  selected: { type: Boolean, default: false },
})
const emit = defineEmits(['select'])

const stroke = computed(() => props.selected ? '#ffe08a' : '#3b2a17')
const groupColor = computed(() => getGroupColor(props.building.group))
const typeKey = computed(() => getTypeKey(props.building))

// Очертания здания: квадратное основание в мире → ромб на экране, стены поднимаем
// на высоту здания. На экране: north — верхний угол ромба, east — правый,
// south — нижний, west — левый.
const faces = computed(() => {
  const { x, y, type } = props.building
  const half = type.size / 2
  const corner = (dx, dy) => worldToScreen(x + dx, y + dy, props.gridSize)
  const north = corner(-half, -half)
  const east = corner(half, -half)
  const south = corner(half, half)
  const west = corner(-half, half)
  const up = (point) => ({ x: point.x, y: point.y - type.height })
  const toPoints = (points) => points.map(point => `${point.x},${point.y}`).join(' ')

  const top = up(worldToScreen(x, y, props.gridSize))

  return {
    top,
    left: toPoints([west, south, up(south), up(west)]),
    right: toPoints([south, east, up(east), up(south)]),
    roof: toPoints([up(north), up(east), up(south), up(west)]),
  }
})

// Форма крыши и деталей по типу здания: шатёр у жилых и главных зданий,
// зубцы у казарм и башни, навес у рынка
const ROOFS = {
  TOWN_CENTER: { kind: 'pyramid', lift: 30 },
  HOUSE: { kind: 'pyramid', lift: 18 },
  BARRACKS: { kind: 'battlements' },
  TOWER: { kind: 'battlements' },
  MARKET: { kind: 'awning', lift: 22 },
  WAREHOUSE: { kind: 'pyramid', lift: 16 },
}

const model = computed(() => {
  const { x, y, type } = props.building
  const half = type.size / 2
  const corner = (dx, dy) => worldToScreen(x + dx, y + dy, props.gridSize)
  const north = corner(-half, -half)
  const east = corner(half, -half)
  const south = corner(half, half)
  const west = corner(-half, half)
  const up = (point, height = type.height) => ({ x: point.x, y: point.y - height })
  const points = list => list.map(point => `${point.x},${point.y}`).join(' ')
  const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  const quad = (a, b, base, height) => {
    const first = up(a, base)
    const second = up(b, base)
    return points([first, second, up(second, height), up(first, height)])
  }

  const upN = up(north)
  const upE = up(east)
  const upS = up(south)
  const upW = up(west)
  const config = ROOFS[typeKey.value] ?? { kind: 'pyramid', lift: Math.round(type.height * 0.5) }
  const lift = config.lift ?? 0
  const apex = { x: (upN.x + upS.x) / 2, y: (upN.y + upS.y) / 2 - lift }
  const flagBase = config.kind === 'battlements' ? { x: (upN.x + upS.x) / 2, y: (upN.y + upS.y) / 2 } : apex

  const merlons = []
  if (config.kind === 'battlements') {
    const merlonHeight = Math.max(6, type.height * 0.18)
    for (const [from, to] of [[upW, upS], [upS, upE]]) {
      for (const t of [0.18, 0.5, 0.82]) {
        const a = along(from, to, t)
        const b = along(from, to, t + 0.12)
        merlons.push(points([a, b, up(b, merlonHeight), up(a, merlonHeight)]))
      }
    }
  }

  return {
    roofKind: config.kind,
    roof: points([upN, upE, upS, upW]),
    roofFrontLeft: points([upW, upS, apex]),
    roofFrontRight: points([upS, upE, apex]),
    roofBackRight: points([upE, upN, apex]),
    roofBackLeft: points([upN, upW, apex]),
    awningLeft: points([upW, upS, apex]),
    awningRight: points([upS, upE, apex]),
    merlons,
    door: quad(along(south, east, 0.18), along(south, east, 0.5), 0, type.height * 0.55),
    window: quad(along(west, south, 0.28), along(west, south, 0.52), type.height * 0.35, type.height * 0.28),
    arrowSlit: typeKey.value === 'TOWER' ? quad(along(south, east, 0.3), along(south, east, 0.4), type.height * 0.5, type.height * 0.22) : null,
    healthY: -(lift + 30),
    flagPole: { x: flagBase.x, y1: flagBase.y, y2: flagBase.y - 24 },
    flag: points([
      { x: flagBase.x, y: flagBase.y - 24 },
      { x: flagBase.x + 18, y: flagBase.y - 20 },
      { x: flagBase.x, y: flagBase.y - 15 },
    ]),
  }
})
</script>

<style scoped lang="scss">
.game-building {
  cursor: pointer;

  &:focus:not(:focus-visible) {
    outline: none;
  }
}
</style>
