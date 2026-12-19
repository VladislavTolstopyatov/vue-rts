// Сохранения игры: несколько слотов в localStorage. Снимок хранит всё состояние мира:
// карту с местностью, объекты, начавшиеся события (вместе с уже построенными путями
// обхода — игра продолжается ровно с того момента, где остановилась), выбор, паузу,
// конец игры и ресурсы групп.
import {
  TYPE_TABLES,
  createUnit,
  createBuilding,
  createResource,
  createResourceAmounts,
  getGroupColor,
  getTypeKey,
  setNextElementId,
} from './objects.js'
import { setNextEventIds } from './events.js'
import { decodeTerrain } from './terrain.js'
import { createStatistics } from './statistics.js'

export const SLOT_COUNT = 5

// 2 — в снимок добавлены нации, дипломатия, режим победы и золото наций
// 3 — месторождения с запасом и складами, груз и направление взгляда юнитов,
//     туман войны и статистика игрового сеанса
const SAVE_VERSION = 3
// Более старые снимки не выбрасываем: недостающие поля дозаполняются при чтении
const MIN_SAVE_VERSION = 1
const STORAGE_PREFIX = 'rts:save:'

const slotKey = (slot) => STORAGE_PREFIX + slot

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const isValidMap = (map) =>
  isObject(map) &&
  Number.isFinite(map.width) &&
  map.width > 0 &&
  Number.isFinite(map.height) &&
  map.height > 0 &&
  Number.isFinite(map.gridSize) &&
  map.gridSize > 0 &&
  isObject(map.terrain) &&
  Number.isInteger(map.terrain.cols) &&
  map.terrain.cols > 0 &&
  Number.isInteger(map.terrain.rows) &&
  map.terrain.rows > 0 &&
  typeof map.terrain.codes === 'string' &&
  map.terrain.codes.length === map.terrain.cols * map.terrain.rows &&
  /^[01]+$/.test(map.terrain.codes)

// Проверка снимка: без обязательных полей загрузка не должна ронять страницу
const isValidSnapshot = (snapshot) =>
  isObject(snapshot) &&
  Number.isInteger(snapshot.version) &&
  snapshot.version >= MIN_SAVE_VERSION &&
  isValidMap(snapshot.map) &&
  Array.isArray(snapshot.elements)

// Приведение старого или неполного снимка к текущему формату
const normalizeSnapshot = (snapshot) => {
  const elements = snapshot.elements.filter(isObject)
  const nations =
    Array.isArray(snapshot.nations) && snapshot.nations.length
      ? snapshot.nations
      : [...new Set(elements.map((row) => row.group).filter(Boolean))].map((id) => ({
          id,
          name: `Нация ${id}`,
          color: getGroupColor(id),
        }))
  return {
    ...snapshot,
    version: SAVE_VERSION,
    scenarioName: snapshot.scenarioName ?? 'Сохранённая игра',
    startedGroups: snapshot.startedGroups ?? nations.length,
    homeView: isObject(snapshot.homeView) ? snapshot.homeView : { x: 0, y: 0 },
    resources: isObject(snapshot.resources) ? snapshot.resources : {},
    fog: isObject(snapshot.fog) ? snapshot.fog : null,
    selectedIds: Array.isArray(snapshot.selectedIds) ? snapshot.selectedIds : [],
    paused: Boolean(snapshot.paused),
    gameOver: snapshot.gameOver ?? null,
    nations,
    relations: isObject(snapshot.relations) ? snapshot.relations : {},
    victory: isObject(snapshot.victory) ? snapshot.victory : { mode: 'destruction' },
    gold: isObject(snapshot.gold) ? snapshot.gold : {},
    statistics: isObject(snapshot.statistics) ? snapshot.statistics : null,
    events: (Array.isArray(snapshot.events) ? snapshot.events : []).filter(isObject),
    elements,
  }
}

// Статус слота: пустой, валидный, старый (мигрируется), повреждённый или из будущей версии
const readSlot = (slot) => {
  let raw
  try {
    raw = localStorage.getItem(slotKey(slot))
  } catch {
    return { status: 'corrupt', snapshot: null }
  }
  if (!raw) return { status: 'empty', snapshot: null }
  let snapshot
  try {
    snapshot = JSON.parse(raw)
  } catch {
    return { status: 'corrupt', snapshot: null }
  }
  if (!isObject(snapshot) || !Number.isInteger(snapshot.version) || snapshot.version < MIN_SAVE_VERSION) {
    return { status: 'corrupt', snapshot: null }
  }
  if (snapshot.version > SAVE_VERSION) return { status: 'unsupported', snapshot: null, version: snapshot.version }
  if (!isValidSnapshot(snapshot)) return { status: 'corrupt', snapshot: null }
  return {
    status: snapshot.version < SAVE_VERSION ? 'legacy' : 'ok',
    snapshot: normalizeSnapshot(snapshot),
    version: snapshot.version,
  }
}

const writeSlot = (slot, snapshot) => {
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(snapshot))
    return true
  } catch {
    return false
  }
}

// Метаданные слотов для меню: сохранение читается целиком только при загрузке игры
export const listSaves = () =>
  Array.from({ length: SLOT_COUNT }, (_, slot) => {
    const { status, snapshot, version } = readSlot(slot)
    if (status === 'empty') return { slot, empty: true }
    if (!snapshot) return { slot, empty: false, corrupt: true, status, version }
    return {
      slot,
      name: snapshot.scenarioName,
      savedAt: snapshot.savedAt,
      mapLabel: `${Math.round(snapshot.map.width / snapshot.map.gridSize)}×${Math.round(snapshot.map.height / snapshot.map.gridSize)} секций`,
      groups: snapshot.startedGroups,
      legacy: status === 'legacy',
      version,
    }
  })

export const loadGameSnapshot = (slot) => readSlot(slot).snapshot

// Дата сохранения для списков слотов (главная страница и меню сохранений)
export const formatSaveDate = (iso) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? 'дата неизвестна' : date.toLocaleString()
}

// Запись текущего состояния игры в слот
export const saveGame = (slot, state) => {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return false
  return writeSlot(slot, serializeGame(state))
}

export const deleteSave = (slot) => {
  try {
    localStorage.removeItem(slotKey(slot))
    return true
  } catch {
    return false
  }
}

// typeKey — стабильный ключ типа из таблицы (objects.js), не зависит от русского названия.
// Без ключа объект не восстановить, поэтому в снимок такая запись не попадает.
const serializeElement = (element) => {
  const typeKey = getTypeKey(element)
  if (!typeKey) return null
  return {
    id: element.id,
    kind: element.kind,
    typeKey,
    x: element.x,
    y: element.y,
    group: element.group ?? null,
    health: element.health,
    attackCooldown: element.attackCooldown ?? 0,
    // Направление взгляда (объёмные юниты) и груз носильщиков
    facing: element.facing ?? 1,
    cargo: element.cargo,
    cargoType: element.cargoType ?? null,
    // Склад: накопленные ресурсы; месторождение: оставшийся запас
    storedResources: element.storedResources,
    stock: element.stock,
  }
}

// Ресурсы склада из снимка: недостающие виды дозаполняются нулями, чтобы старые
// сохранения не теряли новые виды ресурсов (и не получали NaN при пополнении склада)
const normalizeAmounts = (amounts = {}) => ({ ...createResourceAmounts(), ...amounts })

const restoreElement = (row) => {
  if (!isObject(row) || typeof row.typeKey !== 'string') return null
  const type = TYPE_TABLES[row.kind]?.[row.typeKey]
  if (!type) return null
  const element =
    row.kind === 'unit'
      ? createUnit(type, row.x, row.y, row.group)
      : row.kind === 'building'
        ? createBuilding(type, row.x, row.y, row.group)
        : createResource(row.typeKey, row.x, row.y, row.stock)
  return {
    ...element,
    id: row.id,
    health: row.health,
    attackCooldown: row.attackCooldown,
    ...(row.facing !== undefined && { facing: row.facing }),
    ...(row.cargo !== undefined && { cargo: row.cargo, cargoType: row.cargoType ?? null }),
    ...(row.storedResources && { storedResources: normalizeAmounts(row.storedResources) }),
  }
}

// Ресурсы групп из снимка: недостающие ключи дозаполняются нулями
const normalizeResources = (resources = {}) =>
  Object.fromEntries(Object.entries(resources).map(([group, amounts]) => [group, normalizeAmounts(amounts)]))

export const serializeGame = (state) => ({
  version: SAVE_VERSION,
  savedAt: new Date().toISOString(),
  scenarioId: state.scenarioId,
  scenarioName: state.scenarioName,
  startedGroups: state.startedGroups,
  homeView: state.homeView,
  resources: state.resources,
  fog: { explored: state.fog.explored, buildings: state.fog.buildings },
  selectedIds: state.selectedIds,
  paused: state.paused,
  gameOver: state.gameOver,
  // Нации, дипломатия, режим победы и накопленное золото — часть состояния мира
  nations: state.nations,
  relations: state.relations,
  victory: state.victory,
  gold: state.gold,
  statistics: state.statistics,
  map: {
    width: state.map.width,
    height: state.map.height,
    gridSize: state.map.gridSize,
    terrain: {
      cols: state.map.terrain.cols,
      rows: state.map.terrain.rows,
      codes: state.map.terrain.cells.join(''),
    },
  },
  elements: state.elements.map(serializeElement).filter(Boolean),
  // События — простые объекты с координатами и путями обхода, сериализуются как есть
  events: state.events.map((event) => ({ ...event })),
})

export const deserializeGame = (snapshot) => {
  const elements = snapshot.elements.map(restoreElement).filter(Boolean)
  const events = snapshot.events.map((event) => ({
    ...event,
    path: event.path?.map((point) => ({ ...point })) ?? null,
  }))
  const map = {
    width: snapshot.map.width,
    height: snapshot.map.height,
    gridSize: snapshot.map.gridSize,
    terrain: decodeTerrain(snapshot.map.terrain.codes, snapshot.map.terrain.cols, snapshot.map.terrain.rows),
  }
  // Счётчики id продолжаются с максимумов: новые объекты и события не переиспользуют старые id
  setNextElementId(
    [...elements, ...Object.values(snapshot.fog?.buildings ?? {})].reduce(
      (max, element) => Math.max(max, element.id),
      0,
    ) + 1,
  )
  setNextEventIds(
    events.reduce((max, event) => Math.max(max, event.id), 0) + 1,
    events.reduce((max, event) => Math.max(max, event.linkId), 0) + 1,
  )
  return {
    map,
    scenarioId: snapshot.scenarioId,
    scenarioName: snapshot.scenarioName,
    startedGroups: snapshot.startedGroups,
    homeView: snapshot.homeView,
    nations: snapshot.nations,
    relations: snapshot.relations,
    victory: snapshot.victory,
    gold: snapshot.gold,
    statistics: snapshot.statistics ?? createStatistics(snapshot.nations),
    elements,
    events,
    selectedIds: snapshot.selectedIds,
    paused: snapshot.paused,
    gameOver: snapshot.gameOver,
    resources: normalizeResources(snapshot.resources),
    fog: snapshot.fog,
  }
}
