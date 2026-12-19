import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { BUILDING_TYPES, OBJECT_KINDS, TYPE_TABLES, UNIT_TYPES, getTypeKey } from '../objects.js'

describe('getTypeKey', () => {
  it('keeps the registered key when a reactive object is renamed', () => {
    for (const [kind, types] of Object.entries(TYPE_TABLES)) {
      for (const [key, type] of Object.entries(types)) {
        const element = reactive({ kind, type: { ...type, name: 'Renamed' } })
        expect(element.type.key).toBe(key)
        expect(getTypeKey(element)).toBe(key)
      }
    }
  })

  it('does not infer a key from the display name or accept a key from another kind', () => {
    const kind = OBJECT_KINDS.UNIT
    expect(getTypeKey({ kind, type: { name: UNIT_TYPES.SCOUT.name } })).toBeNull()
    expect(getTypeKey({ kind, type: BUILDING_TYPES.TOWER })).toBeNull()
    expect(getTypeKey({ kind, type: { key: 'toString' } })).toBeNull()
  })

  it('accepts a known resourceType without a type object', () => {
    const kind = OBJECT_KINDS.RESOURCE
    expect(getTypeKey({ kind, resourceType: 'gold' })).toBe('gold')
    expect(getTypeKey({ kind, resourceType: 'unknown' })).toBeNull()
  })
})
