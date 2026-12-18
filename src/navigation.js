import TurndownService from 'turndown'
import { blockSelector, extract } from './preview.js'

const skip = '[hidden],[inert],[aria-hidden="true"],[data-markdown-copy="exclude"],[data-dot-request-card],[data-oai-writing-block-surface],button,script,style,svg'
const converter = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' })
converter.addRule('original', {
  filter: node => node.hasAttribute('data-betterdots-original'),
  replacement: (_, node) => '\n\n' + node.textContent + '\n\n'
})

// 在副本上操作，沿用格式预览的原始代码和表格，避免导出高亮层或复制按钮。
function asMarkdown(part) {
  const copy = part.cloneNode(true)
  copy.querySelectorAll(skip).forEach(el => el.remove())
  for (const el of copy.querySelectorAll(blockSelector + ',[data-fitted-message-text],p')) {
    if (!copy.contains(el) || el.parentElement.closest(blockSelector)) continue
    const data = extract(el)
    if (!data) continue
    const pre = document.createElement('pre')
    pre.dataset.betterdotsOriginal = ''
    const { text, lang } = data
    if (data.native || ['markdown','md','mdown','gfm'].includes(lang)) {
      pre.textContent = text
    } else {
      const fence = '`'.repeat((text.match(/`{3,}/g) || []).reduce((n, s) => Math.max(n, s.length + 1), 3))
      pre.textContent = fence + (/^[\w+#.-]+$/.test(lang) ? lang : '') + '\n' +
        text + (text.endsWith('\n') ? '' : '\n') + fence
    }
    el.replaceWith(pre)
  }
  return converter.turndown(copy)
}

function entriesFor(group) {
  if (group.sections.length) return group.sections
  const blocks = group.parts.flatMap(part => Array.from(part.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,pre,table')))
  const first = blocks.find(el => !el.closest(skip) && el.textContent.trim())
  const sample = (first || group.parts[0]).cloneNode(true)
  sample.querySelectorAll(skip).forEach(el => el.remove())
  const text = sample.textContent
  const label = Array.from(text.trim().replace(/\s+/g, ' ')).slice(0, 60).join('')
  return [{ el: group.row, label: label || '回复', depth: 0 }]
}

export function createNavigation(panel, jump, close) {
  const input = panel.querySelector('input')
  const list = panel.querySelector('nav')
  const count = panel.querySelector('[role=status]')
  let items = []
  function render() {
    const query = input.value.trim().toLowerCase()
    const fragment = document.createDocumentFragment()
    let matches = 0
    for (const { group, index, entries } of items) {
      const found = entries.filter(s => s.label.toLowerCase().includes(query))
      if (!found.length) continue
      matches++
      const row = document.createElement('div')
      row.className = 'group'
      const label = document.createElement('span')
      label.textContent = '回复 ' + String(index + 1).padStart(2, '0')
      const copy = document.createElement('button')
      copy.textContent = '复制 Markdown'
      copy.setAttribute('aria-label', '复制第 ' + (index + 1) + ' 组回复为 Markdown')
      copy.onclick = async () => {
        copy.disabled = true
        try {
          const content = group.parts.filter(el => el.isConnected && !el.closest(skip)).map(asMarkdown).filter(Boolean)
          if (!content.length) throw new Error('没有正文')
          await navigator.clipboard.writeText(content.join('\n\n'))
          copy.textContent = '已复制'
        } catch {
          copy.textContent = '复制失败'
        }
        count.textContent = copy.textContent
        setTimeout(() => {
          copy.disabled = false
          copy.textContent = '复制 Markdown'
          if (copy.isConnected) updateCount()
        }, 1600)
      }
      row.append(label, copy)
      for (const { label, depth, el } of found) {
        const link = document.createElement('button')
        link.className = 'target'
        link.style.setProperty('--indent', depth)
        link.textContent = link.title = label
        link.onclick = () => {
          close()
          if (el.isConnected) jump(group, el)
        }
        row.append(link)
      }
      fragment.append(row)
    }
    function updateCount() {
      count.textContent = matches ? matches + ' 组回复' : '没有匹配项'
    }
    updateCount()
    if (!matches) {
      const empty = document.createElement('p')
      empty.textContent = '试试其他标题或段首关键词'
      fragment.append(empty)
    }
    list.replaceChildren(fragment)
  }
  input.addEventListener('input', () => { render(); list.scrollTop = 0 })
  input.addEventListener('keydown', event => {
    if (event.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      list.querySelector('.target')?.click()
    }
  })
  return {
    update(groups) {
      if (panel.hidden) return
      items = groups.map((group, index) => ({ group, index, entries: entriesFor(group) }))
      render()
    },
    open() {
      input.focus()
      list.scrollTop = 0
    },
    clear() {
      input.value = ''
      items = []
      list.replaceChildren()
    }
  }
}
