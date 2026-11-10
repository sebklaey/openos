import asyncio,json,re,subprocess
from pathlib import Path
from playwright.async_api import async_playwright,expect
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':1280,'height':1800})
  page=await context.new_page()
  account=json.loads(Path('/tmp/browser/billing/test-account.json').read_text())
  async def isolated(route):
   path=route.request.url.split('/functions/v1/edna-mcp',1)[1]
   response=await context.request.fetch('http://127.0.0.1:8091'+path,method=route.request.method,headers=route.request.headers,data=route.request.post_data)
   if path == '/billing/checkout' and response.status == 200: Path('/tmp/browser/billing/checkout.json').write_text(await response.text())
   await route.fulfill(response=response)
  await page.route('**/functions/v1/edna-mcp/**',isolated)
  await page.goto('http://localhost:8080/app')
  await page.evaluate('(k)=>localStorage.setItem("ednaAccountKey",k)',account['accountKey'])
  await page.reload()
  await expect(page.get_by_text('"balance": 5300',exact=False)).to_be_visible()
  async with page.expect_response(lambda r:'/billing/checkout' in r.url) as pending:
   await page.get_by_role('button',name='Buy',exact=True).click()
  response=await pending.value
  data=json.loads(Path('/tmp/browser/billing/checkout.json').read_text())
  if response.status!=200: raise RuntimeError('Sandbox checkout failed status '+str(response.status))
  Path('/tmp/browser/billing/checkout.json').write_text(json.dumps(data))
  await expect(page).to_have_url(re.compile(r'https://checkout\.'),timeout=60000)
  await expect(page.get_by_role('textbox',name='Email')).to_be_visible(timeout=60000)
  await expect(page.get_by_text('Sandbox',exact=True)).to_be_visible()
  await page.get_by_role('textbox',name='Email').fill('openos-isolated-test@example.com')
  await page.get_by_role('button',name='Pay with card',exact=True).dispatch_event('click')
  await page.get_by_role('textbox',name='Card number').fill('4242424242424242')
  await page.get_by_role('textbox',name='Expiration',exact=True).fill('12/30')
  await page.get_by_role('textbox',name='Credit or debit card CVC/CVV').fill('123')
  await page.get_by_role('textbox',name='Cardholder name').fill('OpenOS Isolated Test')
  await page.get_by_role('combobox',name='Country or region').select_option('CH')
  async def returned(route):
   await route.fulfill(status=302,headers={'location':route.request.url.replace('https://openos.space','http://localhost:8080')})
  await page.route('https://openos.space/app?checkout=success*',returned)
  await page.get_by_role('button',name='Pay',exact=True).click()
  await expect(page).to_have_url(re.compile(r'http://localhost:8080/app\?checkout=success'),timeout=60000)
  subprocess.run(['deno','run','--no-check','--allow-env','--allow-net','--allow-read','/dev-server/tests/billing/settle.ts'],check=True)
  await page.reload()
  await expect(page.get_by_text('Payment confirmed. Your credits or license are active.',exact=True)).to_be_visible(timeout=60000)
  await expect(page.get_by_text('"balance": 5400',exact=False)).to_be_visible()
  await page.get_by_text('Payment confirmed. Your credits or license are active.',exact=True).screenshot(path='/tmp/browser/billing/activation.png')
  print('Stripe sandbox paid → /app return → actual ledger credit 5400 → UI activation confirmed')
  await browser.close()
asyncio.run(main())
