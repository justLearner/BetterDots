import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const dir = resolve('dist/web')
let context, popupURL
const errors = [], requests = []
const route = 'https://chatgpt.com/c/fixture'
const message = (html, role='assistant') => `<section data-turn="${role}" data-testid="conversation-turn">
  <div data-message-author-role="${role}"><div class="${role === 'assistant' ? 'markdown prose' : 'user-message-bubble'}">${html}</div></div>
</section>`
const note = `<h1>把散步写进旅行日记</h1>
<p>先记住今天最想留下的一个画面。把它放在第一段，再慢慢补上路线和时间。</p>
<h2>从一个细节开始</h2>
<p>在桥边停下来的那一刻，河面刚好亮起了第一盏灯。走上桥后回头看，街角的书店也亮了。</p>
<blockquote>给每一段散步取个名字，翻到那一页就能想起当天的风。</blockquote>
<h2>沿途停靠点</h2>
<table><thead><tr><th>地点</th><th>观察</th><th>时间</th></tr></thead><tbody>
<tr><td>老桥</td><td>暮色中的钢梁</td><td>17:30</td></tr>
<tr><td>街角书店</td><td>橱窗与倒影</td><td>18:00</td></tr></tbody></table>
<h2>整理笔记</h2><pre><code class="language-js">const stops = ["老桥", "街角书店"]\nconsole.log(stops.length)</code></pre>
<h2>保存日记</h2><pre><code class="language-markdown">### 再访计划\n\n- 带上相机\n- 提前半小时出门</code></pre>`
const transcript = message('如何把一次傍晚散步写成日记？','user') + message(note) +
  message('再给我一个表格。','user') + message('<pre><code class="language-csv">地点,记录\n河边,"晚霞,桥影"</code></pre>')
const pageHTML = (html, doc) => `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <style>
    html { color-scheme:light; background:white; color:#232526 }
    html.dark { color-scheme:dark; background:#212121; color:#eee }
    body { margin:0; font:16px/1.55 -apple-system,"PingFang SC",sans-serif }
    header { display:flex; justify-content:space-between; padding:0 20px; height:54px; align-items:center;
      position:sticky; top:0; background:inherit; border-bottom:1px solid #87878724 }
    button { background:none; border:none; font:inherit; color:inherit }
    #scroll { overflow-y:${doc ? 'visible' : 'auto'}; height:${doc ? 'auto' : 'calc(100vh - 55px)'} }
    main { max-width:740px; margin:auto; padding:22px 18px 200px }
    section { margin-bottom:28px }
    .user-message-bubble { background:#eee; margin-left:auto; width:fit-content; padding:10px 16px }
    blockquote { margin:1em 0 }
    table { width:100% }
    pre { overflow:auto }
  </style>
  <header id="page-header"><button>ChatGPT ⌄</button><button>分享　 ···</button></header>
  <div id="scroll"><main>${html}</main></div></html>`

before(async () => {
  // 真实加载 MV3 扩展。所有网络请求在临时配置中截获，测试内容不离开进程。
  context = await chromium.launchPersistentContext('', {
    channel:'chromium', headless:true, viewport:{width:1380,height:820},
    args:['--disable-extensions-except=' + dir, '--load-extension=' + dir]
  })
  context.setDefaultTimeout(4500)
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)))
  await context.route(/^https?:/, r => { requests.push(r.request().url()); return r.abort() })
  const page = await context.newPage()
  await page.goto('chrome://extensions/')
  const item = page.locator('extensions-item').filter({hasText:'BetterDots for ChatGPT'})
  const id = await item.getAttribute('id')
  popupURL = 'chrome-extension://' + id + '/popup.html'
  await page.close()
})
after(async () => {
  await context?.close()
  assert.deepEqual(errors,[])
  assert.deepEqual(requests,[])
})

async function fixture(t, {html=transcript, doc=false, url=route, width=1380}={}) {
  const page = await context.newPage()
  t.after(() => page.close())
  await page.setViewportSize({width,height:820})
  await page.route(url, r => r.fulfill({contentType:'text/html',body:pageHTML(html, doc)}))
  await page.goto(url)
  return page
}
const frame = page => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))
const shot = (page, name) => process.env.DOTS_SCREENSHOTS &&
  page.screenshot({path:process.env.DOTS_SCREENSHOTS + '/' + name + '.png'})

test('扩展只匹配 chatgpt.com，不在其他网站或子域名注入', async t => {
  const manifest = JSON.parse(await readFile(dir + '/manifest.json','utf8'))
  assert.equal(manifest.manifest_version,3)
  assert.deepEqual(manifest.permissions,['storage'])
  assert.deepEqual(manifest.content_scripts.flatMap(s => s.matches),['https://chatgpt.com/*'])
  assert.equal(manifest.host_permissions,undefined)
  for (const url of ['https://other.invalid/','https://help.chatgpt.com/']) {
    const page = await fixture(t,{url})
    await frame(page)
    assert.equal(await page.locator('betterdots-reader').count(),0)
  }
})

test('Web 版原位切换样式，搜目录、滚动内层、复制回复，刷新保留偏好', async t => {
  const page = await fixture(t)
  const settings = page.getByRole('button',{name:'对话排版'})
  await settings.click()
  assert.equal(await page.locator('#project-toggle,#projects').count(),0)
  assert.equal(await page.getByRole('button',{name:/薄荷光点|蓝调回声|落日山岚/}).count(),0)
  await page.getByRole('button',{name:'青墨'}).click()
  await page.getByRole('button',{name:'放大字号'}).click()
  await page.keyboard.press('Escape')
  await page.mouse.click(5,110)
  await frame(page)
  for (const selector of ['.user-message-bubble','.markdown p']) {
    assert.equal(await page.locator(selector).first().evaluate(el => getComputedStyle(el).fontSize),'15px')
  }
  assert.equal(await page.locator('betterdots-preview').count(),4)
  assert.equal(await page.locator('betterdots-preview').last().locator('td').last().textContent(),'晚霞,桥影')
  await shot(page,'web')
  const open = page.getByRole('button',{name:'会话目录'})
  await open.click()
  const nav = page.locator('#navigation')
  assert.equal(await nav.locator('.group').count(),2)
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://chatgpt.com'})
  await nav.getByRole('button',{name:'复制第 1 组回复为 Markdown'}).click()
  await nav.getByText('已复制',{exact:true}).first().waitFor()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  assert.match(copied,/# 把散步写进旅行日记/)
  assert.match(copied,/\| 老桥 \| 暮色中的钢梁 \| 17:30 \|/)
  assert.match(copied,/```js\nconst stops/)
  assert.doesNotMatch(copied,/如何把|再给我|晚霞,桥影/)
  const search = nav.getByRole('searchbox')
  await search.fill('再访')
  await search.press('Enter')
  await frame(page)
  assert.ok(await page.locator('#scroll').evaluate(el => el.scrollTop > 250))
  await page.reload()
  await settings.waitFor()
  assert.equal(await page.locator('html').getAttribute('data-betterdots-style'),'jade')
  assert.equal(await page.locator('.markdown p').first().evaluate(el => getComputedStyle(el).fontSize),'15px')
  assert.equal(await page.evaluate(() => localStorage.length),0)
  await settings.click()
  await page.getByRole('button',{name:'恢复默认'}).click()
})

test('同页切换和流式输出，忽略编辑器、侧栏和折叠内容，支持文档滚动和窄屏', async t => {
  const page = await fixture(t,{html:'<aside>'+message(note)+'</aside><form>'+message(note)+'</form><details>'+message(note)+'</details><div id="thread"></div>',doc:true,width:390})
  await page.locator('betterdots-reader').waitFor({state:'attached'})
  assert.equal(await page.locator('betterdots-preview').count(),0)
  assert.equal(await page.locator('[data-betterdots-web-text]').count(),0)
  const thread = page.locator('#thread')
  await thread.evaluate((el,html) => el.innerHTML=html,message('<h2>第一节</h2>'))
  const open = page.getByRole('button',{name:'会话目录'})
  await open.waitFor()
  await thread.locator('.markdown').evaluate((el,html) => el.insertAdjacentHTML('beforeend',html),note)
  await thread.locator('betterdots-outline').waitFor()
  assert.equal(await page.locator('betterdots-preview').count(),3)
  await page.locator('html').evaluate(el => el.classList.add('dark'))
  await open.click()
  const nav = page.locator('#navigation')
  const panel = await nav.boundingBox()
  assert.ok(panel.x >= 0 && panel.x + panel.width <= 390)
  await nav.getByRole('searchbox').fill('保存')
  await nav.getByRole('searchbox').press('Enter')
  assert.ok(await page.evaluate(() => scrollY > 200))
  await open.click()
  await nav.getByRole('searchbox').fill('第一节')
  await thread.evaluate((el,html) => { history.pushState({},'', '/c/second'); el.innerHTML = html },message('<p>新会话内容</p>'))
  await frame(page)
  assert.equal(await nav.isVisible(),false)
  await open.click()
  assert.equal(await nav.getByRole('searchbox').inputValue(),'')
  assert.equal(await nav.locator('.target').innerText(),'新会话内容')
  assert.equal(await page.locator('betterdots-preview').count(),0)
})

test('工具栏暂停时移除注入内容并恢复原节点，在多个标签同步并跨刷新保持', async t => {
  const first = await fixture(t), second = await fixture(t)
  const popup = await context.newPage()
  t.after(() => popup.close())
  await popup.goto(popupURL)
  const toggle = popup.getByRole('switch')
  await first.locator('betterdots-preview').first().waitFor({state:'attached'})
  await first.evaluate(() => { window.original = document.querySelector('.markdown pre') })
  await toggle.uncheck()
  for (const page of [first,second]) {
    await page.locator('betterdots-reader').waitFor({state:'detached'})
    assert.equal(await page.locator('betterdots-outline,betterdots-preview,[data-betterdots-source],[data-betterdots-style],[data-betterdots-web-text]').count(),0)
  }
  assert.ok(await first.evaluate(() => window.original === document.querySelector('.markdown pre')))
  await second.reload()
  await frame(second)
  assert.equal(await second.locator('betterdots-reader').count(),0)
  await toggle.check()
  for (const page of [first,second]) {
    await page.locator('betterdots-preview').first().waitFor({state:'attached'})
    assert.equal(await page.locator('betterdots-reader').count(),1)
  }
})
