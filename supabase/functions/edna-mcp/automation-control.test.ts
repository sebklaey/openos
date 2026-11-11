import { expect, test } from 'bun:test'
import { automationPaused } from './automation-control.ts'
function db(status?: string, error: any = null) {
  return { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: status ? { status } : null, error }) }) }) }) }
}
test('automatic activation remains paused pending explicit go-live approval', async () => {
  expect(await automationPaused(db('paused'), 'activation_control')).toBe(true)
  expect(await automationPaused(db(), 'activation_control')).toBe(true)
  expect(await automationPaused(db('enabled'), 'activation_control')).toBe(false)
})
test('hourly monitoring remains paused pending explicit go-live approval', async () => {
  expect(await automationPaused(db('paused'), 'monitoring_control')).toBe(true)
  expect(await automationPaused(db(), 'monitoring_control')).toBe(true)
  expect(await automationPaused(db('enabled'), 'monitoring_control')).toBe(false)
})
test('unavailable controls cannot enable either automation', async () => {
  await expect(automationPaused(db(undefined, {}), 'activation_control')).rejects.toThrow('automation_control_unavailable')
  await expect(automationPaused(db(undefined, {}), 'monitoring_control')).rejects.toThrow('automation_control_unavailable')
})