import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/common'
import { parse } from 'csv-parse/browser/esm/sync'
import css from './preview.css'

// 只显示文本和格式。禁止原始 HTML 和自动加载远程图片，链接须由用户点击。
function highlight(text, lang) {
  if (!lang || text.length > 100000 || !hljs.getLanguage(lang)) return ''
  return hljs.highlight(text, { language: lang, ignoreIllegals: true }).value
}
const markdown = new MarkdownIt({ html: false, breaks: true, highlight })
markdown.validateLink = link => /^https?:\/\//i.test(link)
markdown.renderer.rules.image = (tokens, i) =>
  markdown.utils.escapeHtml(tokens[i].content || '图片')
markdown.renderer.rules.link_open = (tokens, i, opts, env, self) => {
  tokens[i].attrSet('rel', 'noreferrer noopener')
  tokens[i].attrSet('target', '_blank')
  return self.renderToken(tokens, i, opts)
}

export const blockSelector = '[data-markdown-copy="code-block"],pre,[data-markdown-table],table'
const sourceAttr = 'data-betterdots-source'
const make = (tag, text) => {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  return el
}
const pipeTable = text => /^\s*\|?[^\n|]+\|[^\n]*\n\s*\|?\s*:?-{2,}:?\s*\|\s*:?-{2,}/m.test(text)

function literalBlock(el) {
  // 有些 Dots 消息会把围栏、竖线表格直接显示在普通段落里。
  if (el.querySelector('a,button,img,code,table,pre,svg')) return
  const nodes = el.matches('p') ? [el] : [...el.children]
  if (!nodes.length || nodes.some(n => !n.matches('p'))) return
  const text = nodes.map(n => {
    if (!n.querySelector('br')) return n.textContent
    const copy = n.cloneNode(true)
    for (const br of copy.querySelectorAll('br')) br.replaceWith('\n')
    return copy.textContent
  }).join('\n').trim()
  const fence = text.match(/^(`{3,}|~{3,})\s*([\w+#.-]*)[ \t]*\n([\s\S]*?)\n\1$/)
  if (fence && !/^(`{3,}|~{3,})/m.test(fence[3])) return { lang: fence[2].toLowerCase(), text: fence[3] }
  if (pipeTable(text) || /^(#{1,6}\s|(?:`{3,}|~{3,})[\w+#.-]*\n)/m.test(text) && text.includes('\n')) {
    return { text, lang: 'markdown' }
  }
}

export function extract(el) {
  if (!el.matches(blockSelector)) return literalBlock(el)
  const table = el.matches('table') ? el : el.matches('[data-markdown-table]') && el.querySelector('table')
  if (table) {
    const rows = [...table.rows].map(r => [...r.cells].map(c => c.textContent.trim().replace(/[\n\t]+/g, ' ')))
    if (!rows.length || !rows[0].length) return
    const lines = rows.map(row => '| ' + row.map(value => value.replaceAll('|', '\\|')).join(' | ') + ' |')
    lines.splice(1, 0, '| ' + rows[0].map(() => '---').join(' | ') + ' |')
    return { lang: 'markdown', native: true, rows, text: lines.join('\n') }
  }
  if (el.matches('[data-markdown-table]')) return
  const body = el.querySelector('[data-markdown-copy-text]') || el.querySelector('code') ||
    el.querySelector('[data-markdown-copy-content],pre')
  if (!body && !el.matches('pre,[data-markdown-copy-text]')) return
  const language = el.dataset.language || body?.dataset.language || el.querySelector('[data-language]')?.dataset.language ||
    body?.className?.match?.(/(?:lang|language)-([\w+#.-]+)/)?.[1] || ''
  const raw = el.getAttribute('data-markdown-copy-text') ?? body?.getAttribute('data-markdown-copy-text')
  const lines = (body || el).querySelectorAll('.line')
  const text = raw ?? (lines.length > 1 ? [...lines].map(line => line.textContent).join('\n') : (body || el).textContent)
  if (!text.trim()) return
  return { lang: language.trim().toLowerCase(), text }
}

function renderTable(rows) {
  const table = make('table')
  const head = table.createTHead()
  const body = table.createTBody()
  rows.forEach((row, index) => {
    const tr = (index ? body : head).insertRow()
    for (const value of row) tr.append(make(index ? 'td' : 'th', value))
  })
  return table
}

function renderPreview(el, data, sheet, state, changed) {
  const { text, lang, native } = data
  const isCSV = lang === 'csv' || lang === 'tsv'
  const isMD = ['md','markdown','mdown','gfm'].includes(lang) || (['','text','plaintext'].includes(lang) && pipeTable(text))
  const rows = data.rows || (isCSV && parse(text, {
    delimiter: lang === 'csv' ? ',' : '\t', bom: true, relax_column_count: true
  }))
  if (rows && (!rows.length || rows.reduce((n, row) => n + row.length, 0) > 5000)) return
  const label = rows ? '表格' : isMD ? 'Markdown' : hljs.getLanguage(lang)?.name || lang || '代码'
  const widget = document.createElement('betterdots-preview')
  widget.setAttribute('data-markdown-copy', 'exclude')
  widget.setAttribute('data-thread-find-skip', 'true')
  const ui = widget.attachShadow({ mode: 'open' })
  ui.adoptedStyleSheets = [sheet]
  const top = make('header')
  top.append(make('strong', label))
  if (rows) top.append(make('small', Math.max(0, rows.length - 1) + ' 行 × ' + rows[0].length + ' 列'))
  top.append(make('span'))
  const body = make('div')
  body.className = 'preview'
  body.tabIndex = 0
  body.setAttribute('aria-label', label + '预览')
  ui.append(top, body)
  function action(title, handler) {
    const button = make('button', title)
    button.type = 'button'
    button.onclick = event => { event.stopPropagation(); handler() }
    top.append(button)
    return button
  }

  const toggle = action(native ? 'Markdown' : '源码', () => { state.source = !state.source; draw(); changed() })
  const wrap = action('换行', () => {
    state.wrap = !state.wrap
    body.classList.toggle('wrap', state.wrap)
    wrap.setAttribute('aria-pressed', state.wrap)
  })
  const copy = action('复制', async () => {
    const value = rows && !state.source ? rows.map(r => r.join('\t')).join('\n') : text
    try {
      await navigator.clipboard.writeText(value)
      copy.textContent = '已复制'
    } catch {
      copy.textContent = '复制失败'
    }
    copy.disabled = true
    setTimeout(() => { copy.disabled = false; copy.textContent = rows && !state.source ? '复制表格' : '复制' }, 1400)
  })

  function draw() {
    const raw = state.source
    const showNative = !!native && !raw
    el.toggleAttribute(sourceAttr, !showNative)
    widget.toggleAttribute('data-native', showNative)
    body.hidden = showNative
    toggle.textContent = raw ? '预览' : native ? 'Markdown' : '源码'
    wrap.hidden = !raw && (rows || isMD)
    wrap.setAttribute('aria-pressed', !!state.wrap)
    copy.textContent = rows && !raw ? '复制表格' : '复制'
    body.replaceChildren()
    body.className = 'preview' + (state.wrap ? ' wrap' : '')
    if (showNative) return
    if (raw || (!isMD && !rows)) {
      const pre = make('pre')
      const code = make('code')
      const colored = raw ? '' : highlight(text, lang)
      if (colored) code.innerHTML = colored
      else code.textContent = text
      pre.append(code)
      body.append(pre)
    } else if (rows) {
      body.append(renderTable(rows))
    } else {
      body.classList.add('markdown')
      body.innerHTML = markdown.render(text)
    }
    for (const table of body.querySelectorAll('table')) {
      const box = make('div')
      box.className = 'scroll'
      table.before(box)
      box.append(table)
    }
  }
  draw()
  return widget
}

export function createPreviews(changed) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  const entries = new Map()
  function remove(el, entry) {
    entry.widget.remove()
    el.removeAttribute(sourceAttr)
    entries.delete(el)
  }
  function update(parts, enabled, dirty) {
    const seen = new Set()
    function attach(part, el) {
      if (el.closest('[data-dot-request-card],[data-oai-writing-block-surface],[data-markdown-copy="exclude"]')) return
      const data = extract(el)
      if (!data || data.text.length > 100000) return
      seen.add(el)
      const last = entries.get(el)
      if (last?.widget.nextElementSibling === el && last.text === data.text && last.lang === data.lang) return
      if (last) remove(el, last)
      const state = last?.state || {}
      try {
        const widget = renderPreview(el, data, sheet, state, () => changed(part))
        if (!widget) return
        el.before(widget)
        entries.set(el, { part, widget, text: data.text, lang: data.lang, state })
      } catch {
        // 未完整输出或无法解析时直接保留原始块。
        el.removeAttribute(sourceAttr)
      }
    }
    if (enabled) for (const part of parts) {
      if (!dirty.has(part)) continue
      for (const el of part.querySelectorAll(blockSelector)) {
        if (!el.parentElement.closest(blockSelector)) attach(part, el)
      }
      for (const fitted of part.querySelectorAll('[data-fitted-message-text]')) attach(part, fitted)
      for (const p of part.querySelectorAll('p')) {
        if (!p.closest(blockSelector + ',[data-fitted-message-text]')) attach(part, p)
      }
    }
    for (const [el, entry] of entries) {
      if (!enabled || !parts.has(entry.part) || (dirty.has(entry.part) && !seen.has(el))) remove(el, entry)
    }
  }
  return { update, get size() { return entries.size }, dispose: () => update([], false) }
}
