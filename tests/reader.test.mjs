import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { scriptFor } from '../src/connection.mjs'
import { chromium } from 'playwright-core'

const install = await readFile(new URL('../dist/reader.js', import.meta.url), 'utf8')
let browser
before(async () => {
  browser = await chromium.launch({ channel: 'chromium', headless: true })
})
after(async () => browser?.close())

const markdown = html => `<div data-markdown-text-style="assistant-message">${html}</div>`
const answer = (text, grouping = '') => `<article class="message-row ${grouping}" data-dot-message="true">
  <div class="message-bubble-wrap"><div class="message-content-line"><div class="message-content-stack">
    <div class="message-body"><div class="message-surface message-bubble-surface">
      <div class="message-bubble"><div class="message-text">${markdown(text)}</div></div>
    </div></div>
  </div></div></div></article>`
const self = text => `<article class="message-row self"><div class="message-body"><div class="message-bubble"><div class="message-text">${markdown(text)}</div></div></div></article>`
const intro = `
  <h1>给城市留一条夜间散步路线</h1>
  <p>我会选<strong>苏州河的南岸</strong>。这条路线从外白渡桥出发，沿着水面向西走。桥下的灯影、旧仓库的砖墙和身后的天际线，走几步就换一个角度。</p>
  <h2>先决定走多远</h2>
  <p>全程按慢走来算，给拍照和停下来吹风留出时间。如果只想用半小时放松一下，可以在第一段结束时折返。</p>
  <table><thead><tr><th>路段</th><th>沿途看点</th><th>停留时间</th></tr></thead>
  <tbody><tr><td>外白渡桥</td><td>桥梁结构与河口倒影</td><td>10 分钟</td></tr>
  <tr><td>乍浦路桥</td><td>夜色中的城市天际线</td><td>15 分钟</td></tr>
  <tr><td>四川路桥</td><td>邮政大楼与沿河步道</td><td>10 分钟</td></tr></tbody></table>
  <h3>什么时候出发</h3>
  <p>日落前抵达河口，能看到天空由浅蓝过渡到靛蓝，水面开始映出沿岸灯光。挑一个天气晴朗的傍晚，靠近水面时记得添件外套。</p>
  <blockquote><p>想拍一张安静的夜景，可以多等几分钟，等游船经过后水面重新变得平静。</p></blockquote>`
const full = intro + `
  <h2>沿河的三个停靠点</h2>
  <p>外白渡桥适合记录建筑的轮廓。沿着步道走向第二座桥，视线会开阔起来。</p>
  <h3>从桥上看河口</h3>
  <p>往东望去，两岸楼群把视线引向水面正中。用手机的普通焦段就可以，不需要带太多设备。</p>
  <h3>从岸边看倒影</h3>
  <p>走下台阶，贴近河岸的栏杆。稍微降低一点机位，河面上的城市倒影会更完整。</p>
  <h2>保存路线</h2>
  <div data-markdown-copy="code-block"><div data-markdown-copy="exclude">不要重复工具栏</div>
    <pre><code data-language="js" data-markdown-copy-text="const path = ['外白渡桥', '乍浦路桥', '四川路桥']">高亮层</code></pre>
  </div>
  <p>在地图上依次标记这三座桥，点开 <code>步行</code> 即可。</p>
  <pre><code>${'line(); // long line '.repeat(25)}</code></pre>
  <h2>返程建议</h2>
  <p>回到亮灯的街道，从这里步行到熟悉的车站。若感觉意犹未尽，可以原路返回，再从反方向看看同一片风景。</p>`

async function fixture(t, html = answer(full), width = 1390) {
  const page = await browser.newPage({ viewport: { width, height: 880 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  t.after(async () => { await page.close(); assert.deepEqual(errors, []) })
  page.setDefaultTimeout(3000)
  await page.route('https://fixture.invalid/', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <html lang="zh-CN" data-theme="light"><meta charset="utf-8">
    <style>
      :root { color-scheme: light; --paper:#fff; --ink:#21252b; --color-text-primary:var(--ink) }
      :root[data-theme=dark] { color-scheme: dark; --paper:#191919; --ink:#ededed }
      body { margin:0; color:var(--ink); background:var(--paper); font:14px/20px -apple-system,"PingFang SC",sans-serif }
      .messages-scroll { overflow:auto; height:100vh }
      .transcript { margin: 0 auto; max-width:736px; padding:64px 16px 120px }
      .message-row { min-width:0; margin:0 0 12px; display:grid; grid-template-columns:88%; justify-items:start }
      .message-row { border:1px solid #6a6a6a; border-radius:16px; box-shadow:0 8px 24px #0002 }
      .message-row.grouped-next { margin-bottom:4px }
      .message-row.self { justify-content:end; justify-items:end }
      .message-body, .message-content-stack { display:flex; flex-direction:column; min-width:0; max-width:100% }
      .message-content-line { display:flex }
      .message-bubble { padding:9px 16px; border-radius:20px; background:#eff1f3; width:fit-content }
      .self .message-bubble { background:#0081cd; color:white }
      .message-text p { margin:0 }
      [data-fitted-message-text] { width:fit-content; font-size:14px; line-height:20px }
      pre { overflow:auto }
    </style>
    <main><div class="messages-scroll" data-role="messages-scroll"><div class="transcript">${html}</div></div></main>
    </html>` }))
  await page.goto('https://fixture.invalid/')
  await page.evaluate(install)
  return page
}
const shot = (page, name) => process.env.DOTS_SCREENSHOTS && page.screenshot({ path: process.env.DOTS_SCREENSHOTS + '/' + name + '.png' })
const frame = page => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))

const fitted = text => `<div data-fitted-message-text data-markdown-text-style="assistant-message"><p><span data-fit-line>${text}</span></p></div>`
const row = '.message-row[data-dot-message=true]'

test('两侧正文同字号，发送消息使用柔和底色，保留操作卡、项目对话与原生事件', async t => {
  const page = await fixture(t, self('帮我安排一条夜间散步路线') +
    answer(fitted('从外白渡桥出发，沿苏州河南岸向西走。'), 'grouped-next') +
    answer(fitted('走到四川路桥，正好可以停下来看水面的倒影。'), 'grouped-previous') +
    self('日落前出发怎么样？') +
    answer(fitted('日落前到河口，先看桥上的天空，再慢慢往西走。')))
  if (process.env.DOTS_SCREENSHOTS) {
    await page.locator('.transcript').screenshot({ path: process.env.DOTS_SCREENSHOTS + '/dots.png' })
  }
  assert.equal(await page.locator('dialog, .launch, betterdots-outline').count(), 0)
  const first = page.locator(row).first()
  const style = el => {
    const cs = getComputedStyle(el)
    return [cs.fontSize, cs.backgroundColor, cs.borderWidth, cs.boxShadow, cs.lineHeight]
  }
  assert.deepEqual((await first.evaluate(style)).slice(1,4), ['rgba(0, 0, 0, 0)', '0px', 'none'])
  assert.equal((await first.locator('.message-bubble').evaluate(style))[1], 'rgba(0, 0, 0, 0)')
  assert.deepEqual(await first.locator('p').evaluate(style), ['14px','rgba(0, 0, 0, 0)','0px','none','24px'])
  assert.equal((await first.boundingBox()).width, (await first.locator('.message-text').boundingBox()).width)
  const mine = page.locator('.self').first()
  const bubble = mine.locator('.message-bubble')
  assert.deepEqual((await mine.evaluate(style)).slice(1,4), ['rgba(0, 0, 0, 0)', '0px', 'none'])
  assert.equal((await bubble.evaluate(style))[1], 'rgb(241, 241, 243)')
  const myText = await mine.locator('[data-markdown-text-style]').evaluate(style)
  assert.equal(myText[0], '14px')
  assert.equal(myText[4], '22px')
  const block = await mine.boundingBox(), badge = await bubble.boundingBox()
  assert.ok(badge.width < block.width * .78 && Math.abs(block.x + block.width - badge.x - badge.width) < 1)
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark')
  assert.equal((await bubble.evaluate(style))[1], 'rgb(48, 48, 51)')
  if (process.env.DOTS_SCREENSHOTS) {
    await page.locator('.transcript').screenshot({ path: process.env.DOTS_SCREENSHOTS + '/dots-dark.png' })
  }
  await page.evaluate(() => {
    document.querySelector('.transcript').insertAdjacentHTML('beforeend',
      '<article class="message-row" data-dot-message="true"><div class="message-content-presentation"><div data-dot-request-card><p>待确认</p></div></div></article>')
    document.body.insertAdjacentHTML('beforeend', '<div class="thread-scroll-container"><div data-final-response><p>项目回复</p></div></div>')
    window.original = document.querySelector('[data-fit-line]')
    window.original.addEventListener('click', () => { window.originalClicked = true })
  })
  assert.equal((await page.locator('[data-dot-request-card] p').evaluate(style))[0], '14px')
  assert.equal((await page.locator('[data-final-response] p').evaluate(style))[0], '14px')
  await first.locator('[data-fit-line]').click()
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  assert.ok(await page.evaluate(() => window.originalClicked && window.original === document.querySelector('[data-fit-line]')))
  assert.equal((await first.locator('p').evaluate(style))[0], '14px')
  assert.equal((await first.evaluate(style))[2], '1px')
  assert.equal((await bubble.evaluate(style))[1], 'rgb(0, 129, 205)')
})

test('长文侧边目录直接滚动对话，原生表格与代码保留', async t => {
  const page = await fixture(t, self('推荐一条河边散步路线，沿途有哪些看点？') + answer(full))
  const nav = page.locator('betterdots-outline[data-side] button')
  assert.equal(await nav.count(), 8)
  await shot(page, 'wide')
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark')
  assert.equal(await nav.first().evaluate(el => getComputedStyle(el).colorScheme), 'dark')
  await shot(page, 'dark')
  const scroll = page.locator('.messages-scroll')
  assert.ok(await scroll.evaluate(el => el.scrollWidth === el.clientWidth))
  assert.equal(await page.locator('table tr').count(), 4)
  assert.equal(await page.evaluate(() => document.querySelectorAll('.message-text pre code').length), 2)
  assert.equal(await page.locator('[data-markdown-copy-text]').getAttribute('data-markdown-copy-text'),
    "const path = ['外白渡桥', '乍浦路桥', '四川路桥']")
  const limit = await scroll.evaluate(el => el.scrollHeight - el.clientHeight)
  // 字号和窗口高度会影响可滚动距离。标题应靠近顶部，末段不够高时则滚至底部。
  for (const [index, name] of [[2, '什么时候出发'], [3, '沿河的三个停靠点'], [7, '返程建议']]) {
    const heading = page.getByRole('heading', { name })
    const start = (await heading.boundingBox()).y + await scroll.evaluate(el => el.scrollTop)
    await nav.nth(index).click()
    await frame(page)
    const y = (await heading.boundingBox()).y
    assert.ok(Math.abs(y - Math.max(76, start - limit)) < 2, `${name} 跳转位置异常：${y}`)
    assert.ok(y < 880)
    assert.equal(await nav.nth(index).getAttribute('aria-current'), 'location')
  }
  await scroll.evaluate(el => el.scrollTop = 0)
  await frame(page)
  assert.equal(await nav.first().getAttribute('aria-current'), 'location')
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  assert.equal(await page.locator('betterdots-outline').count(), 0)
})

test('窄分栏将目录排在正文之前，切换宽度和对话后不残留控件', async t => {
  const page = await fixture(t, self(fitted('想沿着苏州河走一段，最好能看到落日和亮灯后的桥。能帮我选几个适合停下来拍照的位置吗？')) + answer(full), 540)
  const mine = page.locator('.self .message-bubble')
  assert.ok(await mine.evaluate(el => el.scrollWidth <= el.clientWidth && el.offsetHeight > 44))
  const nav = page.locator('.message-bubble betterdots-outline button')
  assert.equal(await nav.count(), 8)
  await shot(page, 'narrow')
  await nav.nth(2).click()
  assert.ok(await page.locator('.messages-scroll').evaluate(el => el.scrollTop > 100))
  await page.setViewportSize({width:1390, height:880})
  await page.locator('betterdots-outline[data-side]').waitFor()
  await page.locator('.messages-scroll').evaluate(el => { el.style.width = '700px' })
  await nav.first().waitFor({state:'attached'})
  await page.locator('.transcript').evaluate(el => el.replaceChildren())
  await frame(page)
  assert.equal(await page.locator('betterdots-outline').count(), 0)
})

test('合并同组文字的标题，跳过操作卡片，后到的消息自动生效', async t => {
  const page = await fixture(t, answer('<p><strong>前半段</strong></p><p>沿着河边走。</p>', 'grouped-next'))
  const thread = page.locator('.transcript')
  await thread.evaluate((el, next) => el.insertAdjacentHTML('beforeend', next),
    answer('<p><strong>后半段</strong></p><p>跨过桥。</p>', 'grouped-previous'))
  await frame(page)
  assert.deepEqual(await page.locator('betterdots-outline button').allTextContents(), ['前半段', '后半段'])
  await thread.evaluate(el => {
    el.lastElementChild.insertAdjacentHTML('beforebegin', '<div class="timestamp-divider">今天</div>')
  })
  await frame(page)
  assert.equal(await page.locator('betterdots-outline').count(), 0)
  assert.equal(await thread.locator('p').last().evaluate(el => getComputedStyle(el).fontSize), '14px')
})

test('没有标题的长回复提供段落跳转，原文依旧可以选中', async t => {
  const page = await fixture(t, answer(['起点','中途','终点'].map(title => '<p>' + title + '沿岸步道。'.repeat(50) + '</p>').join('')))
  const nav = page.locator('betterdots-outline button')
  assert.equal(await nav.count(), 3)
  assert.ok((await nav.nth(1).innerText()).startsWith('中途'))
  assert.equal(await page.locator('.message-text p').count(), 3)
  assert.equal(await page.locator('.message-text').evaluate(el => getComputedStyle(el).userSelect), 'text')
})

test('薄荷光点只标记每组回复的开头，发送气泡跟随亮暗模式，切换后清除装饰', async t => {
  const page = await fixture(t, self('想拍一张有夏天味道的照片。') +
    answer('<p>傍晚去找一面<strong>晒了一天的白墙</strong>。等树影落上去，让一辆单车刚好骑进画面。</p>', 'grouped-next'), 480)
  const toggle = page.getByRole('button', { name:'对话排版' })
  await toggle.click()
  await page.getByRole('button', { name:'薄荷光点' }).click()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width:480, height:380 })
  await page.mouse.click(5, 200)
  const bubble = page.locator('.self .message-bubble').first()
  const fill = () => bubble.evaluate(el => getComputedStyle(el).backgroundImage)
  const dots = () => page.locator('.message-text').evaluateAll(els =>
    els.map(el => getComputedStyle(el, '::before').content !== 'none'))
  const light = await fill()
  assert.match(light, /linear-gradient/)
  const thread = page.locator('.transcript')
  await thread.evaluate((el, next) => el.insertAdjacentHTML('beforeend', next),
    answer('<p>快门按早一点，留住车轮的影子。</p>', 'grouped-previous') +
    self('配一句短文案呢？') + answer('<p>树影晃了晃，夏天骑过去了。</p>'))
  await frame(page)
  assert.deepEqual(await dots(), [false, true, false, false, true])
  await shot(page, 'mint')
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark')
  assert.notEqual(await fill(), light)
  await shot(page, 'mint-dark')
  await thread.locator('.grouped-previous').evaluate(el => el.insertAdjacentHTML('beforebegin', '<div>今天</div>'))
  assert.deepEqual(await dots(), [false, true, true, false, true])
  await toggle.click()
  await page.getByRole('button', { name:'简洁' }).click()
  assert.equal(await fill(), 'none')
  assert.ok(!(await dots()).some(Boolean))
})

test('蓝调回声只标记每组开头，切到落日山岚后短回复按内容收宽，重载保留选择', async t => {
  const page = await fixture(t, self('想拍一张有夏天味道的照片。') +
    answer('<p>傍晚去找一面<strong>晒了一天的白墙</strong>。等树影落上去，让一辆单车刚好骑进画面。</p>', 'grouped-next') +
    answer(fitted('快门按早一点，留住车轮的影子。'), 'grouped-previous') +
    self('配一句短文案呢？') + answer('<p>树影晃了晃，夏天骑过去了。</p>'), 480)
  const choose = async name => {
    await page.getByRole('button', { name:'对话排版' }).click()
    await page.getByRole('button', { name }).click()
    await page.keyboard.press('Escape')
    await page.mouse.click(5, 200)
  }
  const mine = page.locator('.self .message-bubble').first()
  const fill = () => mine.evaluate(el => getComputedStyle(el).backgroundImage)
  const replies = page.locator(row + ' .message-text')
  const waves = () => replies.evaluateAll(els =>
    els.map(el => getComputedStyle(el, '::before').content !== 'none'))
  await page.setViewportSize({ width:480, height:380 })
  await choose('蓝调回声')
  assert.deepEqual(await waves(), [true, false, true])
  const blue = await fill()
  assert.notEqual(blue, 'none')
  await shot(page, 'echo')
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark')
  await shot(page, 'echo-dark')
  await choose('落日山岚')
  assert.deepEqual(await waves(), [false, false, false])
  assert.ok((await replies.last().boundingBox()).width < (await replies.first().boundingBox()).width)
  const dark = await fill()
  assert.notEqual(dark, blue)
  await shot(page, 'dusk-dark')
  await page.evaluate(() => document.documentElement.dataset.theme = 'light')
  const light = await fill()
  assert.notEqual(light, dark)
  await shot(page, 'dusk')
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  assert.equal(await fill(), 'none')
  await page.evaluate(install)
  assert.equal(await fill(), light)
})

test('在原对话切换样式，记住字号和预览开关，不在项目对话显示设置', async t => {
  const page = await fixture(t, self('推荐几个傍晚散步的地方。') + answer(full))
  const toggle = page.getByRole('button', { name:'对话排版' })
  const menu = page.locator('betterdots-settings')
  await toggle.click()
  const props = async () => page.evaluate(() => {
    const css = getComputedStyle(document.querySelector('[data-dot-message] p'))
    return [css.fontSize, css.lineHeight, css.fontFamily]
  })
  await menu.getByRole('button', {name:'青墨'}).click()
  assert.equal((await props())[1], '26px')
  await page.mouse.move(10, 300)
  await shot(page, 'presets')
  await menu.getByRole('button', {name:'书页'}).click()
  assert.match((await props())[2], /Songti/)
  await menu.getByRole('button', {name:'紧凑'}).click()
  assert.equal((await props())[1], '21px')
  await menu.getByRole('button', {name:'放大字号'}).click()
  await menu.getByRole('switch').click()
  await frame(page)
  assert.equal(await page.locator('betterdots-preview').count(), 0)
  assert.equal(await page.locator('[data-betterdots-source]').count(), 0)
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  await page.evaluate(install)
  assert.deepEqual((await props()).slice(0,2), ['15px','22px'])
  assert.equal(await page.locator('betterdots-preview').count(), 0)
  await toggle.click()
  await menu.getByRole('button', { name:'恢复默认' }).click()
  await frame(page)
  assert.deepEqual((await props()).slice(0,2), ['14px','24px'])
  assert.ok(await page.locator('betterdots-preview').count() >= 2)
  await page.keyboard.press('Escape')
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  await page.locator('.messages-scroll').evaluate(el => { el.hidden = true })
  await frame(page)
  assert.equal(await toggle.isVisible(), false)
})

const source = (lang, text) => `<pre data-markdown-copy="code-block"><code data-language="${lang}" data-markdown-copy-content>${text.replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</code></pre>`
const code = "const stops = ['外白渡桥', '乍浦路桥', '四川路桥']\nconst route = stops.join(' → ')\nconsole.log(route)"
const note = '## 沿河散步清单\n\n**日落前**出门，留出十分钟拍照。\n\n- 带一瓶水\n- 提前下载离线地图'
const csv = '路段,亮点,停留时间\n外白渡桥,河口倒影,10 分钟\n乍浦路桥,城市天际线,15 分钟\n四川路桥,沿河步道,10 分钟'

test('代码高亮、换行与原样复制，Markdown/CSV 双向切换，主题跟随客户端', async t => {
  const page = await fixture(t, self('把散步路线整理成代码、笔记和一张时间表。') +
    answer(source('js',code) + source('markdown',note) + source('csv',csv)))
  const blocks = page.locator('betterdots-preview')
  assert.equal(await blocks.count(), 3)
  const js = blocks.nth(0), md = blocks.nth(1), sheet = blocks.nth(2)
  await page.getByRole('button',{ name:'对话排版' }).click()
  await page.getByRole('button', { name:'青墨' }).click()
  await page.keyboard.press('Escape')
  await page.mouse.click(5,200)
  await frame(page)
  await shot(page,'formats')
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await shot(page,'formats-dark')
  assert.equal(await js.getAttribute('data-native'), null)
  assert.equal(await js.locator('pre').innerText(), code)
  assert.ok(await js.locator('.hljs-keyword').count() > 0)
  await js.getByText('换行').click()
  assert.equal(await js.locator('pre').evaluate(e => getComputedStyle(e).whiteSpace), 'pre-wrap')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async text => { window.lastCopy = text }
  }}))
  await js.getByText('复制',{exact:true}).click()
  assert.equal(await page.evaluate(() => window.lastCopy), code)
  assert.equal(await md.locator('h2').textContent(), '沿河散步清单')
  assert.equal(await md.locator('li').count(), 2)
  await md.getByText('源码').click()
  assert.equal(await md.locator('pre').textContent(),note)
  await md.getByText('预览').click()
  assert.equal(await md.locator('strong').last().textContent(),'日落前')
  assert.equal(await sheet.locator('tr').count(),4)
  await sheet.getByText('复制表格').click()
  assert.equal(await page.evaluate(() => window.lastCopy), csv.replaceAll(',', '\t'))
  await sheet.getByText('源码').click()
  assert.equal(await sheet.locator('pre').textContent(),csv)
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  assert.equal(await page.locator('[data-betterdots-source], betterdots-preview').count(),0)
  assert.equal(await page.locator('pre:visible').count(),3)
})

test('只增强 Dot 输出，原始围栏、竖线表格与流式更新不重复创建预览，不执行消息内容', async t => {
  const fence = lines => lines.map(line => '<p><span data-fit-line>' + line + '</span></p>').join('')
  const raw = '<div data-fitted-message-text>' + fence(['```python', 'print(42)', '```']) + '</div>'
  const page = await fixture(t, self(raw) + answer(raw + source('md', '<img src=x onerror="window.ran=true">\n\n![外部图片](https://example.invalid/image.jpg)\n\n[链接](javascript:alert(1))\n\n|名称|数量|\n|---|---|\n|苹果|2|') +
    '<p>|名称|数量|<br>|---|---|<br>|桌子|3|</p>'))
  const blocks = page.locator('betterdots-preview')
  assert.equal(await page.locator('.self betterdots-preview').count(),0)
  assert.equal(await blocks.count(),3)
  assert.equal(await blocks.first().locator('pre').textContent(), 'print(42)')
  assert.equal(await blocks.locator('img,script,a').count(),0)
  assert.equal(await page.evaluate(() => window.ran),undefined)
  assert.equal(await blocks.locator('table').count(),2)
  await page.locator('[data-dot-message] [data-fitted-message-text] p').nth(1).evaluate(n => n.textContent='print(86)')
  await frame(page)
  assert.equal(await blocks.first().locator('pre').textContent(),'print(86)')
  assert.equal(await blocks.count(),3)
})

test('原生表格保持可交互，支持 Markdown 文本及 TSV 预览', async t => {
  const page = await fixture(t, answer('<table><thead><tr><th>编号</th><th>名称</th></tr></thead><tbody><tr><td>1</td><td>书架</td></tr></tbody></table>' +
    source('tsv','项目\t单位\n散步\t分钟')))
  const block = page.locator('betterdots-preview').first()
  const table = page.locator('.message-text > [data-markdown-text-style] > table')
  assert.ok(await table.isVisible())
  await block.getByText('Markdown').click()
  assert.equal(await table.isVisible(), false)
  assert.equal(await block.locator('pre').textContent(),'| 编号 | 名称 |\n| --- | --- |\n| 1 | 书架 |')
  await block.getByText('预览').click()
  assert.ok(await table.isVisible())
  assert.equal(await page.locator('betterdots-preview').last().locator('td').last().innerText(), '分钟')
})

test('窄窗内宽表和超长代码只在各自预览区域滚动，原对话不被撑宽', async t => {
  const many = '名称,编号,内容,日期,用时,地点,状态,负责人\n示例,1,文字,周一,1h,上海,完成,编辑'
  const page = await fixture(t, answer(source('csv', many) + source('python', 'print("abc")'.repeat(35))), 385)
  const sizes = await page.locator('betterdots-preview .preview').evaluateAll(els => els.map(el => el.scrollWidth > el.clientWidth))
  assert.deepEqual(sizes,[true,true])
  const table = page.locator('betterdots-preview').first()
  const originalWidth = (await table.boundingBox()).width
  assert.ok(await page.locator('.messages-scroll').evaluate(el => el.scrollWidth === el.clientWidth))
  await page.getByRole('button', {name:'对话排版'}).click()
  const panel = await page.locator('betterdots-settings #settings').boundingBox()
  assert.ok(panel.x >= 0 && panel.x + panel.width <= 385)
  for (const name of ['薄荷光点','蓝调回声','落日山岚']) {
    await page.getByRole('button', { name }).click()
    assert.ok(await page.locator('.messages-scroll').evaluate(el => el.scrollWidth === el.clientWidth), name)
    if (name !== '薄荷光点') assert.equal((await table.boundingBox()).width, originalWidth)
  }
})

test('会话目录按原顺序找标题、段首和新回复，回车跳转，切换会话清空查询', async t => {
  const page = await fixture(t, self('私有提问') + answer(full) + answer('<p>一条独立的短回复</p>'), 540)
  const open = page.getByRole('button', { name:'会话目录' })
  const panel = page.locator('#navigation')
  const input = panel.getByRole('searchbox')
  await open.click()
  assert.equal(await panel.locator('.group').count(), 2)
  assert.equal(await panel.locator('.target').count(), 9)
  assert.doesNotMatch(await panel.innerText(), /私有提问/)
  await input.fill('短回复')
  assert.equal(await panel.locator('.target').innerText(), '一条独立的短回复')
  await input.press('Enter')
  assert.equal(await panel.isVisible(), false)
  assert.ok(await page.locator('.messages-scroll').evaluate(el => el.scrollTop > 150))
  await open.click()
  assert.equal(await input.inputValue(), '')
  await input.fill('新内容')
  assert.equal(await panel.getByRole('status').innerText(), '没有匹配项')
  await page.locator('.transcript').evaluate((el, text) => el.insertAdjacentHTML('afterbegin', text), answer('<p>新内容</p>'))
  await frame(page)
  assert.equal(await panel.locator('.group span').innerText(), '回复 01')
  await page.keyboard.press('Escape')
  assert.equal(await open.getAttribute('aria-expanded'), 'false')
  await open.click()
  await page.locator('.messages-scroll').evaluate(el => el.hidden = true)
  await frame(page)
  assert.equal(await panel.locator('.target').count(), 0)
  assert.equal(await open.isVisible(), false)
})

test('整组 Markdown 保留表格、列表和源代码，排除本人、隐藏操作、工具栏及相邻回复', async t => {
  const page = await fixture(t, self('私人提问') +
    answer(full + '<button>原生按钮</button><p hidden>隐藏行</p><span data-dot-request-card>操作卡</span>', 'grouped-next') +
    answer('<ul><li>去公园</li></ul>' + source('md',note) + source('ts','const s = "```"'), 'grouped-previous') +
    self('下一个问题') + answer('<p>独立答复</p>'))
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: {
    writeText: async text => { window.lastCopy = text }
  }}))
  await page.getByRole('button', { name:'会话目录' }).click()
  const panel = page.locator('#navigation')
  await panel.getByRole('button', {name:'复制第 1 组回复为 Markdown'}).click()
  const output = await page.evaluate(() => window.lastCopy)
  assert.match(output, /^# 给城市留一条夜间散步路线/)
  assert.ok(output.includes('| 路段 | 沿途看点 | 停留时间 |\n| --- | --- | --- |'))
  assert.ok(output.includes("```js\nconst path = ['外白渡桥', '乍浦路桥', '四川路桥']\n```"))
  assert.match(output, /-\s+去公园/)
  assert.ok(output.includes(note))
  assert.ok(output.includes('````ts\nconst s = "```"\n````'))
  assert.doesNotMatch(output, /私人提问|不要重复工具栏|高亮层|原生按钮|隐藏行|操作卡|下一个问题|独立答复/)
  assert.equal(await panel.getByRole('status').innerText(),'已复制')
  await panel.getByRole('button', {name:'复制第 2 组回复为 Markdown'}).click()
  assert.equal(await page.evaluate(() => window.lastCopy), '独立答复')
  await page.getByRole('button',{name:'对话排版'}).click()
  assert.equal(await panel.isVisible(),false)
})

test('Markdown 预览的内部标题可以跳转，切回源码后目录不保留失效目标', async t => {
  const page = await fixture(t, answer(source('md', '# 开头\n\n' + '沿河向前走。\n\n'.repeat(30) + '## 桥下的路\n\n终点。')))
  const nav = page.locator('betterdots-outline button')
  assert.deepEqual(await nav.allTextContents(), ['开头', '桥下的路'])
  await nav.last().click()
  await frame(page)
  const preview = page.locator('betterdots-preview')
  const box = await preview.locator('.preview').boundingBox()
  const destination = await preview.locator('h2').boundingBox()
  assert.ok(destination.y >= box.y && destination.y + destination.height <= box.y + box.height)
  await preview.getByText('源码').click()
  await frame(page)
  assert.equal(await nav.count(),0)
  await preview.getByText('预览',{exact:true}).click()
  await frame(page)
  assert.equal(await nav.count(),2)
})

test('流式更新保留其他回复的预览状态，超大表格回退到原文', async t => {
  const page = await fixture(t, answer(source('md', note)) + answer(source('csv','x,y\n' + '1,2\n'.repeat(2501))) + answer(source('js','let x')))
  const previews = page.locator('betterdots-preview')
  assert.equal(await previews.count(),2)
  assert.equal(await page.locator('[data-language=csv]').isVisible(),true)
  await previews.first().getByText('源码').click()
  await page.locator('[data-language=js]').evaluate(el => el.textContent += ' = 1')
  await frame(page)
  assert.equal(await previews.first().locator('pre').innerText(),note)
  assert.equal(await previews.last().locator('pre').innerText(),'let x = 1')
})

test('离线体验页无需外网、登录和真实客户端，可打开目录并切换样式', async t => {
  const page = await browser.newPage({ viewport:{width:1400,height:840} })
  t.after(() => page.close())
  const remote = []
  page.on('request', request => { if (!request.url().startsWith('file:')) remote.push(request.url()) })
  await page.context().setOffline(true)
  await page.goto(new URL('../demo.html', import.meta.url).href)
  assert.equal(await page.locator('betterdots-preview').count(),4)
  await shot(page,'demo')
  await page.getByRole('button',{name:'会话目录'}).click()
  assert.equal(await page.locator('#navigation .group').count(),2)
  await page.mouse.move(10,300)
  await shot(page,'navigation')
  await page.getByRole('button',{name:'对话排版'}).click()
  await page.getByRole('button',{name:'青墨'}).click()
  assert.equal(await page.locator('html').getAttribute('data-betterdots-style'),'jade')
  assert.deepEqual(remote,[])
})

test('加载器只操作主窗口，同版本自动启用可重复执行，升级替换且关闭后无残留', async t => {
  const page = await fixture(t)
  const {version} = JSON.parse(await readFile(new URL('../package.json', import.meta.url),'utf8'))
  await page.locator('betterdots-reader').evaluate(el => el.dispose())
  // 让本地合成页面提供客户端主窗口的两个条件，不打开调试端口。
  const invoke = mode => page.evaluate(expression => {
    const location = new URL('app://-/index.html')
    return Function('location','return ' + expression)(location)
  }, scriptFor(mode, version, mode === '--auto' || mode === '--on' ? install : ''))
  assert.equal(await invoke('--on'),null)
  await page.locator('main').evaluate(el => el.setAttribute('data-app-shell-main-surface',''))
  assert.equal(await invoke('--doctor'),false)
  assert.equal((await invoke('--on')).version,version)
  await page.evaluate(() => { window.old = document.querySelector('betterdots-reader') })
  await invoke('--auto')
  assert.ok(await page.evaluate(() => window.old.isConnected))
  await page.evaluate(() => { window.old.status = () => ({ version:'1.0.0' }) })
  await invoke('--auto')
  assert.equal(await page.evaluate(() => window.old.isConnected),false)
  assert.equal(await page.locator('betterdots-reader').count(),1)
  assert.equal((await invoke('--status')).version,version)
  assert.equal(await invoke('--off'),false)
  assert.equal(await page.locator('betterdots-reader,betterdots-preview,betterdots-outline,[data-betterdots-source]').count(),0)
  assert.equal(await page.evaluate(() => document.adoptedStyleSheets.length),0)
})

async function projectPage(t, width = 1000, html = answer('<p>想先了解哪部分代码？</p>')) {
  const page = await fixture(t, html, width)
  await page.evaluate(() => {
    document.querySelector('betterdots-reader').dispose()
    document.body.classList.add('messaging-root')
    const main = document.querySelector('main')
    main.className = 'thread-pane'
    main.setAttribute('data-app-shell-main-surface','')
    main.insertAdjacentHTML('beforeend', `<div class="composer-wrap" style="position:fixed;bottom:8px;left:24px">
      <div data-above-composer-conversation-id="demo"></div>
      <div data-dot-composer="true"><div class="ProseMirror" contenteditable="true"><p>找出客户端的入口</p></div></div>
      <button type="button" onclick="window.sent=true">发送</button></div>`)
    document.body.insertAdjacentHTML('beforeend','<textarea id="other">普通项目草稿</textarea>')
  })
  const rows = [
    {name:'Atlas',path:'/Work/Atlas'},
    {name:'地图服务',path:'/Work/Maps API'},
    {name:'设计手册',path:'/Work/Notes'},
    {name:'Atlas',path:'/Work/Atlas'},
    {name:'无效项目',path:'relative'},
    {name:'无效项目',path:'/Work/../elsewhere'},
    {name:'路线规划',path:'/Work/Routes'}
  ]
  await page.evaluate(expression => Function('location','return ' + expression)(new URL('app://-/index.html')),
    scriptFor('--on', 'fixture', install, rows))
  return page
}

test('本地项目多选、预览、插入和撤销，原草稿与其他编辑器不变，换会话清空', async t => {
  const page = await projectPage(t)
  const toggle = page.getByRole('button',{name:'本地项目'})
  const panel = page.locator('#projects')
  const editor = page.locator('.ProseMirror')
  await toggle.click()
  assert.equal(await panel.getByRole('checkbox').count(),4)
  await panel.getByRole('checkbox',{name:/Atlas/}).check()
  await panel.getByRole('checkbox',{name:/地图服务/}).check()
  await panel.locator('summary').click()
  const preview = panel.locator('details div')
  assert.match(await preview.innerText(),/只读分析/)
  await panel.getByRole('button',{name:'允许修改'}).click()
  const task = await preview.innerText()
  assert.match(task,/修改并验证/)
  assert.match(task,/\/Work\/Atlas.*\/Work\/Maps API/)
  assert.doesNotMatch(task,/Notes|Routes/)
  assert.equal(await editor.innerText(),'找出客户端的入口')
  await page.mouse.move(1,1)
  if (process.env.DOTS_SCREENSHOTS) {
    const rect = await panel.boundingBox()
    await page.screenshot({path:process.env.DOTS_SCREENSHOTS + '/projects.png',
      clip:{x:rect.x-10, y:0, width:rect.width+20, height:rect.y+rect.height+16}})
  }
  await panel.getByRole('button',{name:'插入草稿'}).click()
  assert.equal(await editor.innerText(),'找出客户端的入口 ' + task)
  assert.equal(await page.locator('#other').inputValue(),'普通项目草稿')
  assert.equal(await page.evaluate(() => window.sent),undefined)
  await page.evaluate(() => document.execCommand('undo'))
  assert.equal(await editor.innerText(),'找出客户端的入口')
  await toggle.click()
  assert.equal(await panel.locator('input:checked').count(),2)
  assert.match(await preview.textContent(),/只读分析/)
  await page.locator('[data-above-composer-conversation-id]').evaluate(el => el.dataset.aboveComposerConversationId = 'other')
  await frame(page)
  assert.equal(await panel.isVisible(),false)
  await toggle.click()
  assert.equal(await panel.locator('input:checked').count(),0)
  assert.equal(await panel.locator('#insert-task').isEnabled(),false)
  assert.equal(await page.evaluate(() => localStorage.length),0)
})

test('新 Dot 可以用 @ 搜索，窄窗口和暗色可用，普通项目不显示', async t => {
  const page = await projectPage(t, 354, '')
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  const editor = page.locator('.ProseMirror')
  const panel = page.locator('#projects')
  await editor.fill('请检查 @Atl')
  await panel.waitFor()
  assert.equal(await panel.getByRole('checkbox').count(),1)
  assert.equal(await page.evaluate(() => document.activeElement.className),'ProseMirror')
  const box = await panel.boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 354)
  await panel.getByRole('checkbox').check()
  await panel.locator('#insert-task').click()
  assert.match(await editor.innerText(),/^请检查 @Atl .*\/Work\/Atlas.*只读分析/)
  await page.locator('[data-dot-composer]').evaluate(el => el.removeAttribute('data-dot-composer'))
  await frame(page)
  assert.equal(await page.locator('#project-toggle').isVisible(),false)
})

test('手动添加文件和文件夹只传路径，拿不到路径或找不到编辑器时可手动处理', async t => {
  const page = await projectPage(t)
  await page.context().grantPermissions(['clipboard-write','clipboard-read'],{origin:'https://fixture.invalid'})
  await page.locator('#project-toggle').click()
  const panel = page.locator('#projects')
  const files = panel.locator('input[multiple]')
  const file = {name:'map.ts',mimeType:'text/plain',buffer:Buffer.from('PRIVATE_FILE_CONTENT')}
  await files.setInputFiles(file)
  assert.match(await panel.getByRole('status').innerText(),/无法取得路径/)
  await page.evaluate(() => {
    window.electronBridge = {getPathForFile:file=>'/Work/' + (file.webkitRelativePath || file.name)}
  })
  await files.setInputFiles([file, {...file,name:'styles.css'}])
  await panel.locator('input[webkitdirectory]').evaluate(el => {
    const file = new File(['PRIVATE_FILE_CONTENT'], 'hidden.txt')
    Object.defineProperty(file,'webkitRelativePath',{value:'Atlas UI/src/hidden.txt'})
    const data = new DataTransfer()
    data.items.add(file)
    el.files = data.files
    el.dispatchEvent(new Event('change'))
  })
  const input = panel.getByRole('searchbox')
  await input.fill('/Work/项目文档/')
  await input.press('Enter')
  assert.equal(await panel.locator('input:checked').count(),4)
  await page.locator('.ProseMirror').evaluate(el => el.remove())
  await panel.locator('#insert-task').click()
  assert.match(await panel.getByRole('status').innerText(),/请复制说明/)
  await panel.locator('#copy-task').click()
  await panel.getByText(/说明已复制/).waitFor()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  assert.match(copied,/"\/Work\/map.ts".*"\/Work\/styles.css".*"\/Work\/Atlas UI".*"\/Work\/项目文档"/)
  assert.doesNotMatch(copied,/hidden.txt|PRIVATE_FILE_CONTENT/)
  await panel.getByRole('button',{name:'清空选择'}).click()
  assert.equal(await panel.locator('#copy-task').isEnabled(),false)
  await page.locator('[data-dot-composer]').evaluate(el => el.dataset.dotComposer = 'another-dot')
  await frame(page)
  await page.locator('#project-toggle').click()
  assert.equal(await panel.getByText('map.ts').count(),0)
})
