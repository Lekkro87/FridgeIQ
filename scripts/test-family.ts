import assert from 'node:assert/strict'
import { mixUid } from '../src/lib/familyId.ts'

const recipe = '3f2b8c1a-9d4e-4f6a-b7c2-1a2b3c4d5e6f'
const anna = 'a1111111-2222-4333-8444-555555555555'
const ben = 'b9999999-8888-4777-8666-555544443333'

assert.match(mixUid(recipe, anna), /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
assert.equal(mixUid(mixUid(recipe, anna), anna), recipe) // hin und zurück
assert.notEqual(mixUid(recipe, anna), mixUid(recipe, ben)) // jede Person hat ihre eigene Zeile
console.log('Familie: alle Tests bestanden')
