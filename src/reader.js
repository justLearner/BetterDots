// 两个客户端共享排版、预览与目录。页面定位、滚动区域和偏好存储由各自的入口提供。
import themes from './themes.css'
import { sectionsFor } from './article.js'
import { createAppearance } from './appearance.js'
import { createPreviews } from './preview.js'

export function mountReader(surface) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(themes + surface.css)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

  const host = document.createElement('betterdots-reader')
  host.style.display = 'contents'
  document.body.append(host)

  // 目录只跳转到原消息，格式预览独立于原始节点。
  const outlineSheet = new CSSStyleSheet()
  outlineSheet.replaceSync(`
    :host {
      all: initial; color-scheme: inherit; display: block; -webkit-app-region: no-drag; user-select: none;
      color: var(--color-text-primary, light-dark(#222830, #e9ecf2));
      font: 13px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
      --muted: color-mix(in srgb, currentColor 70%, transparent);
      --link: var(--betterdots-accent, light-dark(#1d5fbb, #94bdff));
    }
    :host([hidden]) { display: none !important }
    :host([data-side]) { position: fixed; z-index: 10; max-height: 50vh }
    nav { overflow: auto; max-height: inherit; overscroll-behavior: contain; scrollbar-width: thin }
    header { padding: 0 0 8px 13px; font-weight: 600 }
    button {
      appearance: none; cursor: pointer; background: none; display: block; width: 100%;
      margin: 0; font: inherit; color: var(--muted); text-align: left;
      padding: 6px 4px 6px calc(12px + 11px * var(--depth));
      white-space: nowrap; text-overflow: ellipsis; overflow: hidden;
      border: 0; border-left: 2px solid color-mix(in srgb, currentColor 20%, transparent);
    }
    button:hover, button[aria-current] { color: var(--link); border-color: currentColor }
    button:focus-visible { outline: 2px solid var(--link); outline-offset: -2px }
    :host(:not([data-side])) nav {
      display: flex; align-items: center; padding: 4px 0 9px; gap: 0; white-space: nowrap;
      border-bottom: 1px solid color-mix(in srgb, currentColor 12%, transparent);
      margin-bottom: 10px;
    }
    :host(:not([data-side])) header { padding: 0 12px 0 0 }
    :host(:not([data-side])) button { flex: none; width: auto; max-width: 14em; padding: 2px 10px }
  `)

  const { scope, rowSelector, partSelector, paneAttributes = [] } = surface
  const paneNodes = [scope, ...paneAttributes.map(name => '[' + name + ']')].join(',')
  const groups = new Map()
  const resize = new ResizeObserver(() => schedule())
  const controller = new AbortController()
  let visible = 0
  const changedParts = new Set()
  const previews = createPreviews(part => {
    changedParts.add(part)
    schedule(true)
  })
  let previewEnabled
  let ordered = []
  let newContent = true, previousPane
  const appearance = createAppearance(host, controller.signal, () => schedule(true), jump, surface)

  function jump(group, el) {
    const scroll = group.container
    const top = surface.bounds(scroll).top + 24
    const preview = el.closest('.preview.markdown')
    if (preview) preview.scrollTop += el.getBoundingClientRect().top - preview.getBoundingClientRect().top - 16
    scroll.scrollTop += (preview || el).getBoundingClientRect().top - top
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate([{ backgroundColor: 'rgba(89, 148, 236, .20)' }, { backgroundColor: 'transparent' }], 850)
    }
    group.selected = { el, at: scroll.scrollTop }
    schedule()
  }

  function setOutline(group, sections) {
    const same = group.sections?.length === sections.length &&
      sections.every((s, i) => s.el === group.sections[i].el && s.label === group.sections[i].label && s.depth === group.sections[i].depth)
    if (same) return
    group.sections = sections
    group.selected = null
    if (!sections.length) {
      group.outline?.remove()
      group.outline = null
      return
    }
    if (!group.outline) {
      const el = document.createElement('betterdots-outline')
      el.setAttribute('data-markdown-copy', 'exclude')
      el.setAttribute('data-thread-find-skip', 'true')
      el.attachShadow({ mode: 'open' }).adoptedStyleSheets = [outlineSheet]
      group.outline = el
    }
    const nav = document.createElement('nav')
    nav.setAttribute('aria-label', '本条回复目录')
    const header = document.createElement('header')
    header.textContent = '目录'
    nav.append(header)
    for (const section of sections) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = section.label
      button.title = section.label
      button.style.setProperty('--depth', section.depth)
      button.onclick = event => {
        event.stopPropagation()
        jump(group, section.el)
      }
      section.button = button
      nav.append(button)
    }
    group.outline.shadowRoot.replaceChildren(nav)
  }

  function collect() {
    ordered = []
    newContent = true
    const seen = new Set()
    let group
    for (const row of document.querySelectorAll(rowSelector)) {
      if (row.closest('[hidden],[inert],[aria-hidden="true"]')) continue
      const parts = surface.parts(row).filter(el =>
        !el.closest('[hidden],[inert],[aria-hidden="true"],[data-dot-request-card],[data-oai-writing-block-surface]'))
      if (!parts.length) continue
      if (group && surface.continues?.(row, group.last)) {
        group.parts.push(...parts)
        group.last = row
      } else {
        group = groups.get(row)
        if (!group) {
          group = { row }
          resize.observe(row)
          groups.set(row, group)
        }
        group.container = surface.container(row)
        group.last = row
        group.parts = parts
        seen.add(row)
        ordered.push(group)
      }
    }
    const messages = new Set()
    for (const [row, group] of groups) {
      if (!seen.has(row)) {
        group.outline?.remove()
        resize.unobserve(row)
        groups.delete(row)
      } else {
        for (const part of group.parts) messages.add(part)
      }
    }
    // 流式回复通常只改最后一个正文节点。其余回复复用现有预览和目录。
    const reset = previewEnabled !== appearance.prefs.preview
    previewEnabled = appearance.prefs.preview
    for (const group of ordered) {
      if (reset || group.previous?.length !== group.parts.length ||
          group.parts.some((part, i) => part !== group.previous[i])) {
        for (const part of group.parts) changedParts.add(part)
      }
      group.previous = group.parts
    }
    surface.styleParts?.(messages)
    previews.update(messages, previewEnabled, changedParts)
    for (const group of ordered) {
      if (group.parts.some(part => changedParts.has(part))) setOutline(group, sectionsFor(group.parts))
    }
    changedParts.clear()
  }

  function place() {
    visible = 0
    const bounds = new Map()
    let activePane
    for (const group of groups.values()) {
      const { container, row, last, outline, parts } = group
      if (!bounds.has(container)) {
        const frame = surface.bounds(container)
        if (frame.width && frame.bottom > frame.top && frame.left < innerWidth && frame.right > 0) activePane = container
        bounds.set(container, frame)
      }
      const frame = bounds.get(container)
      const first = row.getBoundingClientRect()
      const bottom = last === row ? first.bottom : last.getBoundingClientRect().bottom
      const onScreen = first.width > 0 && first.top < frame.bottom && bottom > frame.top
      if (onScreen) visible++
      if (!outline) continue

      // 右侧空间不够时，目录直接排在回复开头，不覆盖正文或输入框。
      const room = frame.right - first.right
      if (!first.width) {
        outline.hidden = true
        continue
      }
      if (room < 225) {
        if (outline.nextElementSibling !== parts[0]) parts[0].before(outline)
        outline.removeAttribute('data-side')
        outline.removeAttribute('style')
        outline.hidden = false
      } else {
        if (outline.parentNode !== host) host.append(outline)
        outline.setAttribute('data-side', '')
        const top = Math.max(first.top + 10, frame.top + 26)
        const available = Math.min(bottom, frame.bottom) - top
        outline.hidden = !onScreen || available < 78
        if (outline.hidden) continue
        outline.style.top = Math.round(top) + 'px'
        outline.style.left = Math.round(first.right + 44) + 'px'
        outline.style.width = Math.min(228, room - 59) + 'px'
        outline.style.maxHeight = Math.min(available, innerHeight * .55) + 'px'
      }
      if (!onScreen) continue
      if (group.selected && Math.abs(container.scrollTop - group.selected.at) > 2) group.selected = null
      const current = group.selected?.el ||
        group.sections.findLast(s => s.el.getBoundingClientRect().top <= frame.top + 64)?.el ||
        group.sections[0].el
      for (const { el, button } of group.sections) {
        if (el !== current) button.removeAttribute('aria-current')
        else if (!button.hasAttribute('aria-current')) {
          button.setAttribute('aria-current', 'location')
          const nav = button.parentElement
          if (outline.hasAttribute('data-side')) {
            const y = button.getBoundingClientRect().top - nav.getBoundingClientRect().top
            if (y < 0 || y + button.offsetHeight > nav.clientHeight) nav.scrollTop += y - nav.clientHeight / 2
          }
        }
      }
    }
    activePane ??= surface.emptyPane?.()
    appearance.position(activePane, newContent || activePane !== previousPane ? ordered : null)
    previousPane = activePane
    newContent = false
  }

  let dirty = false, cancelPending
  function refresh() {
    cancelPending = null
    if (dirty) { dirty = false; collect() }
    place()
  }
  function schedule(rescan = false) {
    dirty ||= rescan
    if (cancelPending) return
    if (document.hidden) {
      const id = setTimeout(refresh, 150)
      cancelPending = () => clearTimeout(id)
    } else {
      const id = requestAnimationFrame(refresh)
      cancelPending = () => cancelAnimationFrame(id)
    }
  }
  const observer = new MutationObserver(records => {
    // 忽略输入区、Codex 任务输出和目录自身的变更。
    for (const change of records) {
      if (change.type === 'childList' && [...change.addedNodes, ...change.removedNodes]
        .every(node => node.localName?.startsWith('betterdots-'))) continue
      const target = change.target.nodeType === Node.TEXT_NODE ? change.target.parentElement : change.target
      const part = target?.closest(partSelector)
      if (part?.closest(scope)) changedParts.add(part)
      if (target?.closest(scope) ||
          paneAttributes.includes(change.attributeName) ||
          change.type === 'attributes' && target?.querySelector(scope) ||
          [...change.addedNodes, ...change.removedNodes].some(n =>
            n.matches?.(paneNodes) || n.querySelector?.(paneNodes))) {
        schedule(true)
      }
    }
  })
  observer.observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['data-markdown-copy-text','data-language','aria-hidden','hidden','inert', ...surface.attributes, ...paneAttributes]
  })
  const { signal } = controller
  window.addEventListener('scroll', () => schedule(), { capture: true, signal })
  window.addEventListener('resize', () => schedule(), { signal })
  document.addEventListener('visibilitychange', () => {
    cancelPending?.()
    dirty = true
    refresh()
  }, { signal })
  host.dispose = () => {
    observer.disconnect()
    resize.disconnect()
    controller.abort()
    surface.styleParts?.(new Set())
    previews.dispose()
    appearance.dispose()
    cancelPending?.()
    for (const group of groups.values()) group.outline?.remove()
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet)
    host.remove()
  }
  host.status = () => ({ version: __BETTERDOTS_VERSION__, replies: groups.size, visible, inline: true, preset: appearance.prefs.preset, previews: previews.size })
  collect()
  place()
  return host
}
