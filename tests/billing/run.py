import os, subprocess, pathlib, json, secrets, shutil
root=pathlib.Path(__file__).resolve().parents[2]
# Refuse to overwrite a running or unknown cluster; clean only our stopped cluster.
cluster=pathlib.Path('/tmp/openos-validation/pg')
if (cluster/'postmaster.pid').exists(): raise RuntimeError('Stop the existing isolated test cluster before rerunning')
if cluster.exists():
 if not (cluster/'PG_VERSION').exists(): raise RuntimeError('Unknown test directory; refusing to remove it')
 shutil.rmtree(cluster)
subprocess.run(['mkdir','-p','/tmp/browser/billing','/tmp/openos-validation/socket'],check=True)
subprocess.run(['chown','-R','1000:1000','/tmp/openos-validation'],check=True)
def demote():
 os.setgroups([]); os.setgid(1000); os.setuid(1000)
env={'PATH':os.environ['PATH'],'HOME':'/tmp/openos-validation'}
subprocess.run(['initdb','-D','/tmp/openos-validation/pg','-A','trust','-U','test_admin'],env=env,preexec_fn=demote,check=True,stdout=open('/tmp/openos-validation/init.log','w'))
subprocess.run(['pg_ctl','-D','/tmp/openos-validation/pg','-l','/tmp/openos-validation/pg.log','-o','-p 55432 -k /tmp/openos-validation/socket -h 127.0.0.1','start'],env=env,preexec_fn=demote,check=True)
pg={**env,'PGHOST':'127.0.0.1','PGPORT':'55432','PGUSER':'test_admin','PGDATABASE':'postgres','PGSSLMODE':'disable'}
for stmt in ['CREATE ROLE anon','CREATE ROLE authenticated','CREATE ROLE service_role BYPASSRLS','CREATE DATABASE openos_test']:
 subprocess.run(['psql','-v','ON_ERROR_STOP=1','-c',stmt],env=pg,check=True)
pg['PGDATABASE']='openos_test'
for file in ['supabase/migrations/0003_edna_mcp.sql','drizzle/migrations/0006_autonomous_operations.sql']:
 subprocess.run(['psql','-v','ON_ERROR_STOP=1','-f',str(root/file)],env=pg,check=True,stdout=subprocess.DEVNULL)
# Explicit test-only enablement in the isolated database, never in production.
subprocess.run(['psql','-v','ON_ERROR_STOP=1','-c',"INSERT INTO edna_operations(key,status,code) VALUES ('activation_control','enabled','isolated_test'),('monitoring_control','enabled','isolated_test')"],env=pg,check=True)
imports={'https://esm.sh/@supabase/supabase-js@2':str(root/'tests/billing/postgres-adapter.ts'),str(root/'supabase/functions/_shared/stripe.ts'):str(root/'tests/billing/sandbox-stripe.ts')}
pathlib.Path('/tmp/openos-validation/import-map.json').write_text(json.dumps({'imports':imports}))
# Test-only keys, generated independently; never reuse production ledger/webhook secrets.
key_script="const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-384'},true,['sign','verify']); console.log(JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)))"
jwk=subprocess.check_output(['deno','eval',key_script],env=env,text=True).strip()
webhook=secrets.token_hex(32)
pathlib.Path('/tmp/browser/billing/webhook-secret').write_text(webhook)
srv={**env,'SUPABASE_URL':'http://127.0.0.1:8091','SUPABASE_SERVICE_ROLE_KEY':'isolated-test-only','EDNA_LEDGER_MASTER':secrets.token_hex(32),'EDNA_LEDGER_SIGNING_KEY_JWK':jwk,'STRIPE_WEBHOOK_SECRET':webhook}
pathlib.Path('/tmp/browser/billing/test-master').write_text(srv['EDNA_LEDGER_MASTER'])
pathlib.Path('/tmp/browser/billing/test-signing-key').write_text(jwk)
for key in ['STRIPE_SANDBOX_API_KEY','LOVABLE_API_KEY']:
 srv[key]=os.environ[key]
# Subscription fixture only for local regression renewals; actual checkout uses Stripe sandbox.
srv['OPENOS_TEST_SUBSCRIPTIONS']=json.dumps({'sub_test_renewal':{'metadata':{'accountId':'b'*32,'tier':'pro'},'items':{'data':[{'price':{'unit_amount':990000,'currency':'eur'},'current_period_end':1893456000}]}}})
pathlib.Path('/tmp/browser/billing/serve.ts').write_text("const serve = Deno.serve; Deno.serve = ((handler: any) => serve({ hostname: '127.0.0.1', port: 8091 }, handler)) as typeof Deno.serve; await import('/dev-server/supabase/functions/edna-mcp/index.ts');")
p=subprocess.Popen(['deno','run','--no-check','--allow-env','--allow-net','--allow-read','--import-map=/tmp/openos-validation/import-map.json','/tmp/browser/billing/serve.ts'],cwd='/dev-server',env=srv,stdout=open('/tmp/browser/billing/server.log','w'),stderr=subprocess.STDOUT,start_new_session=True)
pathlib.Path('/tmp/browser/billing/server.pid').write_text(str(p.pid))
print('Isolated PostgreSQL ready; sandbox-only function starting on 8091')

import urllib.request,time
try:
 for attempt in range(100):
  try:
   urllib.request.urlopen('http://127.0.0.1:8091/healthz'); break
  except OSError: time.sleep(0.1)
 else: raise RuntimeError('Isolated function did not start')
 def run(args): subprocess.run(args,cwd=root,check=True)
 run(['bun','test','supabase/functions/edna-mcp/payment-rules.test.ts','supabase/functions/edna-mcp/automation-control.test.ts'])
 run(['deno','test','supabase/functions/edna-mcp/webhook-signature.test.ts'])
 peak_only = os.environ.get('OPENOS_TEST_PEAK_ONLY') == '1'
 for file in (['peak.test.ts'] if peak_only else ['flow-and-load.test.ts','scale.test.ts']):
  run(['deno','run','--no-check','--allow-env','--allow-net','--allow-read','--allow-write','tests/billing/'+file])
 if not peak_only: run(['python3','tests/billing/purchase.py'])
 if not peak_only and os.environ.get('OPENOS_TEST_ANNUAL') == '1':
  run(['deno','run','--no-check','--allow-env','--allow-net','--allow-read','--allow-write','tests/billing/annual-renewal.ts'])
 subprocess.run(['pg_dump','-Fc','-f','/tmp/openos-validation/backup.dump'],env=pg,check=True)
 subprocess.run(['psql','-c','CREATE DATABASE openos_restore'],env=pg,check=True)
 restore={**pg,'PGDATABASE':'openos_restore'}
 subprocess.run(['pg_restore','--exit-on-error','-d','openos_restore','/tmp/openos-validation/backup.dump'],env=restore,check=True)
 if not peak_only: run(['deno','run','--no-check','--allow-env','--allow-net','--allow-read','tests/billing/verify-restore.ts'])
finally:
 p.terminate()
 subprocess.run(['pg_ctl','-D','/tmp/openos-validation/pg','stop'],env=env,preexec_fn=demote,check=True)
 for name in ['test-master','test-signing-key','webhook-secret','test-account.json','checkout.json']:
  pathlib.Path('/tmp/browser/billing/'+name).unlink(missing_ok=True)
