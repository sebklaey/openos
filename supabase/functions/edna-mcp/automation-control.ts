export async function automationPaused(db: any, key: 'activation_control' | 'monitoring_control') {
  const { data, error } = await db.from('edna_operations').select('status').eq('key', key).maybeSingle()
  // A control lookup failure must never accidentally enable automation.
  if (error) throw new Error('automation_control_unavailable')
  return data?.status !== 'enabled'
}