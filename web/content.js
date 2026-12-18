import { mountReader } from '../src/reader.js'
import css from './chatgpt.css'

// 仅处理主对话中有明确角色和正文标记的回复。跳过编辑器、工具面板与未展开的内容。
const main = ':is(main,[role="main"])'
const role = '[data-message-author-role]'
const author = '[data-message-author-role="assistant"]'
const scope = main + ' :is(' + role + ',[data-turn])'
const rowSelector = main + ' :is(' + author + ',[data-turn="assistant"]:not(:has(' + role + ')))'
const partSelector = ':is(.markdown,.prose)'
const excluded = 'aside,nav,dialog,form,[contenteditable="true"],[role="dialog"],details:not([open]),[data-testid*="reasoning"],[data-testid*="thought"]'

function parts(row) {
  if (row.closest(excluded)) return []
  const candidates = row.matches(partSelector) ? [row] : [...row.querySelectorAll(partSelector)]
  return candidates.filter(el => !el.closest(excluded) && el.closest(rowSelector) === row &&
    (el === row || !row.contains(el.parentElement.closest(partSelector))))
}

// ChatGPT 的滚动容器随布局变化，有时在 main 外层，有时由文档滚动。
function container(row) {
  for (let parent = row.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(getComputedStyle(parent).overflowY)) return parent
  }
  return document.scrollingElement
}

function header() {
  return document.querySelector('#page-header,main > header,[data-testid="page-header"],header:has([data-testid="model-switcher-dropdown-button"])')
}

function bounds(pane) {
  const doc = pane === document.scrollingElement
  const rect = pane.getBoundingClientRect()
  const composer = document.querySelector('#thread-bottom, #prompt-textarea')?.getBoundingClientRect()
  const top = Math.max(doc ? 0 : rect.top, header()?.getBoundingClientRect().bottom || 52)
  const bottom = Math.min(doc ? innerHeight : rect.bottom, innerHeight)
  return {
    width:rect.width, left:rect.left, right:Math.min(rect.right,innerWidth), top,
    bottom:Math.min(bottom, composer?.top > top ? composer.top : bottom) - 10
  }
}

// 在原生工具之间找可用空白，给模型选择器、分享和账户按钮留出空间。
function tools(pane) {
  const bar = header()
  const frame = (document.querySelector(main) || pane).getBoundingClientRect()
  const end = Math.min(innerWidth, frame.right) - 12
  const controls = [...(bar?.querySelectorAll('button,a,[role="button"],h1') || [])]
    .map(el => el.getBoundingClientRect()).filter(b => b.width && b.right > frame.left && b.left < end)
    .sort((a,b) => a.left - b.left)
  let left = Math.max(8, frame.left + 12)
  let gap = 0, edge = end
  for (const b of [...controls, { left:end + 8, right:end }]) {
    const space = b.left - 8 - left
    if (space > gap) { gap = space; edge = b.left - 8 }
    left = Math.max(left, b.right + 8)
  }
  const small = gap < 122 || frame.width < 560
  const box = bar?.getBoundingClientRect()
  const fits = box && gap >= 72
  const y = fits ? Math.max(6, box.top + (box.height - 30) / 2) : Math.max(8,(box?.bottom ?? 48) + 6)
  return { frame, small, x:(fits ? edge : end) - (small ? 72 : 122), y }
}

let reader
const settings = chrome.storage.local.get({enabled:true, appearance:null})
settings.then(state => { if (state.enabled) enable(state) })

function enable(state) {
  if (reader) return
  let styled = new Set()
  reader = mountReader({
    css, scope, rowSelector, partSelector, parts, container, bounds, tools,
    attributes: ['data-message-author-role','data-turn','open','data-message-id'],
    // 样式和目录共用同一批正文，忽略侧栏、折叠区和交互卡片。
    styleParts(parts) {
      for (const el of styled) if (!parts.has(el)) el.removeAttribute('data-betterdots-web-text')
      for (const el of parts) if (!styled.has(el)) el.setAttribute('data-betterdots-web-text','')
      styled = parts
    },
    load: () => state.appearance,
    save: appearance => chrome.storage.local.set({appearance})
  })
}
chrome.storage.local.onChanged.addListener(async changes => {
  const state = await settings
  if (changes.appearance) state.appearance = changes.appearance.newValue
  if (!changes.enabled) return
  if (changes.enabled.newValue !== false) enable(state)
  else {
    reader?.dispose()
    reader = null
  }
})
