import postgres from 'npm:postgres@4.1.0'

// Explicit loopback-only connection: never inherit the production PG* variables.
export const sql = postgres({ host: '127.0.0.1', port: 55432, database: 'openos_test', username: 'test_admin', password: '', ssl: false, max: 20 })
class Query {
  private filters: string[] = []
  private args: any[] = []
  private verb = 'select'
  private values: any
  private columns = '*'
  private one = false
  private count = false
  private head = false
  private cap = ''
  private sort = ''
  constructor(private table: string) {
    if (!/^edna_[a-z_]+$/.test(table)) throw new Error('test_table_only')
  }
  select(columns = '*', options: any = {}) { this.columns = columns; this.count = options.count === 'exact'; this.head = options.head; return this }
  eq(key: string, value: any) { return this.filter(key, '=', value) }
  neq(key: string, value: any) { return this.filter(key, '<>', value) }
  gte(key: string, value: any) { return this.filter(key, '>=', value) }
  private filter(key: string, op: string, value: any) { this.args.push(value); this.filters.push(`"${key}" ${op} $${this.args.length}`); return this }
  in(key: string, values: any[]) { this.args.push(values); this.filters.push(`"${key}" = ANY($${this.args.length})`); return this }
  limit(n: number) { this.cap = ` LIMIT ${Number(n)}`; return this }
  order(key: string, options: any = {}) { this.sort = ` ORDER BY "${key}" ${options.ascending === false ? 'DESC' : 'ASC'}`; return this }
  single() { this.one = true; return this }
  maybeSingle() { this.one = true; return this }
  insert(value: any) { this.verb = 'insert'; this.values = value; return this }
  update(value: any) { this.verb = 'update'; this.values = value; return this }
  upsert(value: any, options: any = {}) { this.verb = options.ignoreDuplicates ? 'ignore' : 'upsert'; this.values = value; return this }
  then(resolve: any, reject: any) { return this.execute().then(resolve, reject) }
  private async execute() {
    try {
      const where = this.filters.length ? ` WHERE ${this.filters.join(' AND ')}` : ''
      const table = `public."${this.table}"`
      let rows: any
      if (this.verb === 'select') {
        rows = await sql.unsafe(`SELECT ${this.count ? 'count(*)::int AS total' : this.columns} FROM ${table}${where}${this.sort}${this.cap}`, this.args)
      } else {
        const value = Object.fromEntries(Object.entries(this.values).filter(([, v]) => v !== undefined))
        const keys = Object.keys(value)
        const vals = Object.values(value).map(v => v && typeof v === 'object' ? sql.json(v as any) : v)
        if (this.verb === 'update') {
          const setters = keys.map((key, i) => `"${key}"=$${this.args.length + i + 1}`).join(',')
          rows = await sql.unsafe(`UPDATE ${table} SET ${setters}${where} RETURNING *`, [...this.args, ...vals])
        } else {
          const primary: Record<string, string> = { edna_mcp_accounts: 'account_id', edna_payment_events: 'event_id', edna_mcp_signups: 'ip', edna_mcp_sessions: 'session_id', edna_operations: 'key' }
          const conflict = this.verb === 'insert' ? '' : this.verb === 'ignore' ? ' ON CONFLICT DO NOTHING' : ` ON CONFLICT ("${primary[this.table]}") DO UPDATE SET ${keys.map(k => `"${k}"=EXCLUDED."${k}"`).join(',')}`
          rows = await sql.unsafe(`INSERT INTO ${table} (${keys.map(k => `"${k}"`).join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})${conflict} RETURNING *`, vals as any)
        }
      }
      return { data: this.head ? null : this.one ? rows[0] || null : rows, count: this.count ? rows[0]?.total : null, error: null }
    } catch (error: any) { return { data: null, error: { message: error.message, code: error.code } } }
  }
}
export function createClient() {
  return {
    from: (name: string) => new Query(name),
    rpc: async (name: string, params: any) => {
      if (name !== 'edna_commit_account') throw new Error('test_rpc_only')
      try {
        const rows = await sql`SELECT public.edna_commit_account(${params.p_account}, ${params.p_revision}, ${sql.json(params.p_patch)}, ${params.p_event}) AS committed`
        return { data: rows[0]?.committed, error: null }
      } catch (error: any) { return { data: null, error: { message: error.message } } }
    },
  }
}