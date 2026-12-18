import css from './appearance.css'
import { createNavigation } from './navigation.js'

export function createAppearance(host, signal, changed, jump, surface) {
  const presets = [
    ['plain', '简洁', '清晰无衬线'],
    ['jade', '青墨', '青绿与留白'],
    ['book', '书页', '宋体长文'],
    ['compact', '紧凑', '节省行距'],
    ...(surface.extraPresets ?? [])
  ]
  const defaults = { preset: 'plain', size: 14, preview: true }
  const prefs = { ...defaults }
  try {
    const saved = surface.load()
    if (presets.some(([id]) => id === saved?.preset)) prefs.preset = saved.preset
    if (Number.isInteger(saved?.size) && saved.size >= 12 && saved.size <= 18) prefs.size = saved.size
    if (typeof saved?.preview === 'boolean') prefs.preview = saved.preview
  } catch { /* 无持久化权限时，设置仅在本窗口内有效。 */ }

  const el = document.createElement('betterdots-settings')
  const ui = el.attachShadow({ mode: 'open' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  ui.adoptedStyleSheets = [sheet]
  el.hidden = true
  host.append(el)
  ui.innerHTML = `
    <button id="browse" title="会话目录" aria-label="会话目录" aria-controls="navigation" aria-expanded="false">
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6" aria-hidden="true">
        <path d="M7 5h10M7 10h10M7 15h10M3 5h.3M3 10h.3M3 15h.3"/>
      </svg>
    </button>
    <button id="toggle" title="对话排版" aria-label="对话排版" aria-controls="settings" aria-expanded="false">
      <span>Aa</span><b>排版</b>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m2 4 4 4 4-4"/></svg>
    </button>
    <section id="navigation" hidden aria-label="会话目录">
      <header>会话目录<span role="status"></span></header>
      <input type="search" placeholder="搜索标题或段首" aria-label="搜索标题或段首" autocomplete="off" spellcheck="false">
      <nav aria-label="已加载的回复"></nav>
      <small>仅显示已加载的回复</small>
    </section>
    <section id="settings" hidden aria-label="排版选项">
      <header>对话排版<button id="reset">恢复默认</button></header>
      <div class="choices">${presets.map(([id, label, hint]) => `
        <button data-preset="${id}" aria-label="${label}" title="${hint}">
          <i aria-hidden="true">文</i><span>${label}<small>${hint}</small></span>
          <svg width="13" height="13" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.8" fill="none"><path d="m2.5 8 3.4 3.4L13.5 4"/></svg>
        </button>`).join('')}</div>
      <div class="row">正文字号<div class="step">
        <button id="minus" aria-label="缩小字号">−</button><output></output><button id="plus" aria-label="放大字号">+</button>
      </div></div>
      <div class="row"><span>格式预览<small>代码、Markdown 与表格</small></span>
        <button id="preview" aria-label="格式预览" role="switch"></button>
      </div>
    </section>`
  const $ = selector => ui.querySelector(selector)
  const root = document.documentElement
  let pane
  function apply(save) {
    const anchor = pane && [...pane.querySelectorAll(surface.rowSelector)].find(row => row.getBoundingClientRect().bottom > 64)
    const top = anchor?.getBoundingClientRect().top
    const atEnd = pane && pane.scrollHeight - pane.clientHeight - pane.scrollTop < 4
    root.dataset.betterdotsStyle = prefs.preset
    root.style.setProperty('--betterdots-base-size', prefs.size + 'px')
    for (const button of ui.querySelectorAll('[data-preset]')) {
      button.setAttribute('aria-pressed', button.dataset.preset === prefs.preset)
    }
    $('output').textContent = prefs.size + ' px'
    $('#minus').disabled = prefs.size <= 12
    $('#plus').disabled = prefs.size >= 18
    $('#preview').setAttribute('aria-checked', prefs.preview)
    if (!save) return
    try { surface.save({ ...prefs }) } catch {}
    if (atEnd) pane.scrollTop = pane.scrollHeight
    else if (anchor) pane.scrollTop += anchor.getBoundingClientRect().top - top
    changed()
  }
  const trigger = $('#toggle')
  const settings = $('#settings')
  const browse = $('#browse')
  const directory = $('#navigation')
  let groups = []
  const navigation = createNavigation(directory, jump, () => { toggle(); browse.focus({ preventScroll: true }) })
  const projects = surface.createProjects?.(ui, signal, () => toggle(), () => toggle(projects.panel, false))
  const panels = new Map([[settings, trigger], [directory, browse]])
  if (projects) panels.set(projects.panel, projects.button)
  let opened
  function toggle(panel, focus = true) {
    opened = panel
    for (const [item, button] of panels) {
      item.hidden = item !== panel
      button.setAttribute('aria-expanded', !item.hidden)
    }
    if (projects) {
      if (projects.panel.hidden) projects.close()
      else projects.open(focus)
    }
    if (directory.hidden) navigation.clear()
    else {
      navigation.update(groups)
      navigation.open()
    }
  }
  for (const [panel, button] of panels) button.onclick = () => toggle(panel.hidden ? panel : null)
  for (const button of ui.querySelectorAll('[data-preset]')) {
    button.onclick = () => { prefs.preset = button.dataset.preset; apply(true) }
  }
  $('#plus').onclick = () => { prefs.size++; apply(true) }
  $('#minus').onclick = () => { prefs.size--; apply(true) }
  $('#preview').onclick = () => { prefs.preview = !prefs.preview; apply(true) }
  $('#reset').onclick = () => { Object.assign(prefs, defaults); apply(true) }
  document.addEventListener('pointerdown', event => {
    if (opened && !event.composedPath().includes(el)) toggle()
  }, { capture: true, signal })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing && opened) {
      const inPanel = event.composedPath().includes(el)
      if (inPanel) {
        event.preventDefault()
        event.stopPropagation()
      }
      const origin = panels.get(opened)
      toggle()
      if (inPanel) origin.focus({ preventScroll: true })
    }
  }, { capture: true, signal })
  apply(false)

  let page = location.pathname
  function position(container, ordered) {
    const changedPane = container !== pane || page !== location.pathname
    if (projects?.setPane(container, changedPane) || changedPane) toggle()
    page = location.pathname
    if (ordered) {
      groups = ordered.filter(g => g.container === container)
      navigation.update(groups)
    }
    pane = container
    el.hidden = !pane
    if (!pane) return
    const { x, y, small, frame } = surface.tools(pane)
    el.toggleAttribute('data-compact', small)
    el.style.left = Math.max(6, x) + 'px'
    el.style.top = y + 'px'
    const right = x + (small ? 72 : 122) + (projects ? 36 : 0)
    for (const panel of panels.keys()) {
      const panelWidth = Math.min(panel === projects?.panel ? 378 : 320, innerWidth - 16, Math.max(220, frame.width - 16))
      const left = Math.min(innerWidth - panelWidth - 8, Math.max(8, frame.left + 8, right - panelWidth))
      panel.style.left = left - Math.max(6, x) + 'px'
      panel.style.width = panelWidth + 'px'
      panel.style.maxHeight = Math.max(100, innerHeight - y - 48) + 'px'
    }
  }
  return { prefs, position, dispose() {
    delete root.dataset.betterdotsStyle
    root.style.removeProperty('--betterdots-base-size')
    el.remove()
  } }
}
