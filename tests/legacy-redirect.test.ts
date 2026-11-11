import { expect, test } from 'bun:test'
import { isLegacyEdnaPath } from '../src/lib/legacy-redirect.ts'

test('old /EDNA/ addresses are treated as legacy paths', () => {
  expect(isLegacyEdnaPath('/EDNA/')).toBe(true)
  expect(isLegacyEdnaPath('/EDNA')).toBe(true)
  expect(isLegacyEdnaPath('/EDNA/chain/')).toBe(true)
  expect(isLegacyEdnaPath('/EDNA/field-test/')).toBe(true)
  expect(isLegacyEdnaPath('/edna/')).toBe(true)
})

test('current addresses are not treated as legacy paths', () => {
  expect(isLegacyEdnaPath('/')).toBe(false)
  expect(isLegacyEdnaPath('/app')).toBe(false)
  expect(isLegacyEdnaPath('/chain/')).toBe(false)
  expect(isLegacyEdnaPath('/overview')).toBe(false)
  expect(isLegacyEdnaPath('/sensor/')).toBe(false)
  // "EDNA" only as a prefix of a longer segment is not the legacy folder.
  expect(isLegacyEdnaPath('/EDNAx')).toBe(false)
})
