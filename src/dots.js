import { mountReader } from './reader.js'
import css from './reader.css'
import { createProjects } from './projects.js'

const key = 'betterdots:appearance:v2'
const partSelector = '.message-body .message-text'

mountReader({
  css, partSelector, createProjects,
  extraPresets: [
    ['mint', '薄荷光点', '光点与渐变气泡'],
    ['echo', '蓝调回声', '声波与深蓝气泡'],
    ['dusk', '落日山岚', '晚霞与远山']
  ],
  scope: '.messages-scroll',
  paneAttributes: ['data-above-composer-conversation-id','data-dot-composer'],
  // Dots 两侧都使用 assistant-message，须排除自己发出的消息。
  rowSelector: '.messages-scroll article.message-row[data-dot-message="true"]:not(.self):not(:has(.message-content-presentation))',
  attributes: ['data-dot-message','data-message-render-skipped','data-app-shell-active-page'],
  emptyPane: () => [...document.querySelectorAll('.messaging-root .thread-pane:has([data-dot-composer]) .messages-scroll[data-role="messages-scroll"]')]
    .find(pane => pane.clientWidth && pane.clientHeight && !pane.closest('[hidden],[inert],[aria-hidden=true]')),
  parts: row => [...row.querySelectorAll(partSelector)],
  continues: (row, last) => row.classList.contains('grouped-previous') && row.previousElementSibling === last,
  container: row => row.closest('.messages-scroll'),
  load: () => JSON.parse(localStorage.getItem(key)),
  save: prefs => localStorage.setItem(key, JSON.stringify(prefs)),
  bounds(container) {
    const rect = container.getBoundingClientRect()
    const composer = container.closest('main')?.querySelector('.composer-wrap')
    return {
      width: rect.width, left: rect.left,
      top: Math.max(rect.top, 52),
      bottom: Math.min(rect.bottom, composer?.getBoundingClientRect().top || innerHeight) - 10,
      right: Math.min(rect.right, innerWidth)
    }
  },
  tools(pane) {
    const frame = pane.getBoundingClientRect()
    const header = [...document.querySelectorAll('[data-app-shell-main-titlebar]')].find(n => {
      const box = n.getBoundingClientRect()
      return box.width && box.left < frame.right && box.right > frame.left
    })
    const right = Math.min(frame.right, innerWidth)
    const center = frame.left + frame.width / 2
    const controls = header ? [...header.querySelectorAll('button')].map(n => n.getBoundingClientRect())
      .filter(r => r.width && r.left > center && r.left < right) : []
    const edge = Math.min(right, ...controls.map(b => b.left)) - 10
    const small = edge < center + 220
    const x = edge < frame.left + 120 ? frame.left + 12 : edge - (small ? 108 : 158)
    return { x, y: (header ? header.getBoundingClientRect().top : frame.top) + 8, small, frame }
  }
})
