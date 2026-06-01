import assert from 'node:assert/strict'
import {
  parsePath, isRepeatingPath, getByPath, setByPath,
  aggregate, evalPath, flattenFields, findFieldByPath, pathExists,
} from '../fieldPath.js'

let passed = 0
let failed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name) }
  catch (e) { failed++; console.error('  ✗', name, '\n   ', e.message) }
}

console.log('parsePath')
test('parses single segment', () => {
  assert.deepEqual(parsePath('weight'), [{ id: 'weight', wildcard: false }])
})
test('parses nested', () => {
  assert.deepEqual(parsePath('workout.duration'), [
    { id: 'workout', wildcard: false },
    { id: 'duration', wildcard: false },
  ])
})
test('parses wildcard', () => {
  assert.deepEqual(parsePath('sets[*].weight'), [
    { id: 'sets', wildcard: true },
    { id: 'weight', wildcard: false },
  ])
})
test('throws on bad segment', () => {
  assert.throws(() => parsePath('1bad'), /Invalid path/)
})
test('empty path returns []', () => {
  assert.deepEqual(parsePath(''), [])
})

console.log('\nisRepeatingPath')
test('detects [*]', () => assert.equal(isRepeatingPath('sets[*].x'), true))
test('rejects plain', () => assert.equal(isRepeatingPath('a.b.c'), false))

console.log('\ngetByPath — flat')
test('top-level scalar', () => {
  assert.equal(getByPath({ weight: 100 }, 'weight'), 100)
})
test('missing key returns undefined', () => {
  assert.equal(getByPath({}, 'weight'), undefined)
})

console.log('\ngetByPath — group')
test('into group', () => {
  assert.equal(getByPath({ workout: { duration: 45 } }, 'workout.duration'), 45)
})
test('missing intermediate returns undefined', () => {
  assert.equal(getByPath({}, 'workout.duration'), undefined)
})

console.log('\ngetByPath — repeating')
test('wildcard returns array', () => {
  const v = { sets: [{ weight: 100 }, { weight: 110 }, { weight: 120 }] }
  assert.deepEqual(getByPath(v, 'sets[*].weight'), [100, 110, 120])
})
test('wildcard on missing returns []', () => {
  assert.deepEqual(getByPath({}, 'sets[*].weight'), [])
})
test('wildcard skips undefined subfields', () => {
  const v = { sets: [{ weight: 100 }, {}, { weight: 120 }] }
  assert.deepEqual(getByPath(v, 'sets[*].weight'), [100, 120])
})
test('nested wildcard inside group', () => {
  const v = { workout: { sets: [{ w: 1 }, { w: 2 }] } }
  assert.deepEqual(getByPath(v, 'workout.sets[*].w'), [1, 2])
})

console.log('\nsetByPath')
test('sets top-level', () => {
  assert.deepEqual(setByPath({}, 'weight', 100), { weight: 100 })
})
test('sets nested, preserves siblings', () => {
  const r = setByPath({ a: 1 }, 'b.c', 2)
  assert.deepEqual(r, { a: 1, b: { c: 2 } })
})
test('rejects wildcard write', () => {
  assert.throws(() => setByPath({}, 'sets[*].x', 1), /wildcard/)
})

console.log('\naggregate')
test('sum', () => assert.equal(aggregate([1, 2, 3], 'sum'), 6))
test('avg', () => assert.equal(aggregate([2, 4], 'avg'), 3))
test('max', () => assert.equal(aggregate([1, 5, 3], 'max'), 5))
test('min', () => assert.equal(aggregate([1, 5, 3], 'min'), 1))
test('count', () => assert.equal(aggregate([1, 2, 3], 'count'), 3))
test('first', () => assert.equal(aggregate([1, 2, 3], 'first'), 1))
test('last', () => assert.equal(aggregate([1, 2, 3], 'last'), 3))
test('max on empty returns null', () => assert.equal(aggregate([], 'max'), null))
test('non-array passthrough', () => assert.equal(aggregate(42, 'sum'), 42))

console.log('\nevalPath')
test('scalar without aggregation', () => {
  assert.equal(evalPath({ w: 10 }, 'w'), 10)
})
test('repeating with aggregation', () => {
  const v = { sets: [{ w: 10 }, { w: 20 }, { w: 30 }] }
  assert.equal(evalPath(v, 'sets[*].w', 'max'), 30)
  assert.equal(evalPath(v, 'sets[*].w', 'sum'), 60)
})
test('repeating without aggregation returns array', () => {
  const v = { sets: [{ w: 10 }, { w: 20 }] }
  assert.deepEqual(evalPath(v, 'sets[*].w', null), [10, 20])
})

console.log('\nflattenFields')
test('flat fields', () => {
  const fs = [{ id: 'a', type: 'int' }, { id: 'b', type: 'string' }]
  const flat = flattenFields(fs)
  assert.deepEqual(flat.map(x => x.path), ['a', 'b'])
})
test('group nested', () => {
  const fs = [{
    id: 'workout', type: 'group',
    fields: [{ id: 'name', type: 'string' }, { id: 'duration', type: 'int' }],
  }]
  const flat = flattenFields(fs)
  assert.deepEqual(flat.map(x => x.path), ['workout', 'workout.name', 'workout.duration'])
})
test('repeating injects [*]', () => {
  const fs = [{
    id: 'sets', type: 'group', repeating: true,
    fields: [{ id: 'weight', type: 'int' }, { id: 'reps', type: 'int' }],
  }]
  const flat = flattenFields(fs)
  assert.deepEqual(flat.map(x => x.path), ['sets', 'sets[*].weight', 'sets[*].reps'])
})
test('group-in-repeating nesting', () => {
  const fs = [{
    id: 'workout', type: 'group',
    fields: [{
      id: 'sets', type: 'group', repeating: true,
      fields: [{ id: 'weight', type: 'int' }],
    }],
  }]
  const flat = flattenFields(fs)
  assert.deepEqual(flat.map(x => x.path), ['workout', 'workout.sets', 'workout.sets[*].weight'])
})

console.log('\nfindFieldByPath / pathExists')
test('finds nested field', () => {
  const fs = [{ id: 'w', type: 'group', fields: [{ id: 'n', type: 'int' }] }]
  assert.equal(findFieldByPath(fs, 'w.n').id, 'n')
})
test('missing returns null', () => {
  assert.equal(findFieldByPath([{ id: 'a' }], 'b'), null)
})
test('pathExists true/false', () => {
  const fs = [{ id: 'a', type: 'int' }]
  assert.equal(pathExists(fs, 'a'), true)
  assert.equal(pathExists(fs, 'b'), false)
})

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
