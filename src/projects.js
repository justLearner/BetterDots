import css from './projects.css'

// 路径只是草稿中的引用。不要读取 File 内容，也不要用文件名猜测绝对路径。
function cleanPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || /[\x00-\x1f\x7f\u2028\u2029]/.test(value)) return
  const path = value.replace(/\/+$/, '')
  if (path && !path.split('/').some(part => part === '..' || part === '.')) return path
}

function pickedPath(file, folder) {
  const path = window.electronBridge?.getPathForFile?.(file)
  if (!folder) return path
  // webkitRelativePath 含所选目录本身。只取首个文件定位目录，不逐个导入。
  const relative = file.webkitRelativePath
  if (relative.includes('/') && path?.endsWith('/' + relative)) {
    return path.slice(0, path.length - relative.length + relative.indexOf('/'))
  }
}

function instruction(paths, edit) {
  const scope = [...paths].map(path => JSON.stringify(path)).join('、')
  return '请在已连接的 Mac 上让本地 Codex 处理这些路径：' + scope + '。' +
    (edit ? '只在指定范围内按任务要求修改并验证。' : '只读分析，不修改文件或运行会写入数据的命令。') +
    '如果无法访问，请先告诉我。'
}

function findEditor(root) {
  const fields = root?.querySelectorAll('[data-dot-composer] :is([contenteditable="true"],textarea:enabled:not([readonly]))') || []
  const visible = [...fields].filter(field => field.clientWidth && field.clientHeight &&
    !field.closest('[hidden],[inert],[aria-hidden=true],[data-dot-request-card]'))
  return visible.length === 1 ? visible[0] : null
}

// 只在明确点击时执行普通文本编辑，保留原草稿和撤销操作，不替换编辑器或触发发送。
function appendDraft(field, text) {
  if (!field) return false
  const read = () => field.value ?? field.textContent
  const original = read()
  if (original.includes(text)) return true
  field.focus({ preventScroll:true })
  if (field !== document.activeElement) return false
  if (field.isContentEditable) {
    const selection = getSelection()
    selection.selectAllChildren(field)
    selection.collapseToEnd()
  } else field.setSelectionRange(original.length, original.length)
  document.execCommand('insertText', false, (original ? ' ' : '') + text)
  return read().includes(text)
}

export function createProjects(ui, signal, dismiss, suggest) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(css)
  ui.adoptedStyleSheets = [...ui.adoptedStyleSheets, sheet]
  const button = document.createElement('button')
  button.id = 'project-toggle'
  button.title = '本地项目'
  button.setAttribute('aria-label', '本地项目')
  button.setAttribute('aria-controls', 'projects')
  button.setAttribute('aria-expanded', 'false')
  button.innerHTML = `<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 6V4.8c0-.9.7-1.6 1.6-1.6H8l2.2 2.3h6.2c.9 0 1.6.7 1.6 1.6v7.7c0 .9-.7 1.6-1.6 1.6H3.6c-.9 0-1.6-.7-1.6-1.6V6ZM2 8h16"/>
  </svg><i hidden></i>`
  const panel = document.createElement('section')
  panel.id = 'projects'
  panel.hidden = true
  panel.setAttribute('aria-label', '选择本地项目')
  panel.innerHTML = `
    <header>本地项目<button id="project-clear" disabled>清空选择</button></header>
    <input type="search" aria-label="搜索本地项目" placeholder="搜索项目、@项目名或粘贴绝对路径" autocomplete="off" spellcheck="false">
    <div id="project-list"></div>
    <div id="project-pick">
      <button id="pick-folder">＋ 文件夹</button><input type="file" webkitdirectory hidden>
      <button id="pick-files">＋ 文件</button><input type="file" multiple hidden>
    </div>
    <div id="project-mode" role="group" aria-label="任务要求">
      <button aria-pressed="true">只读分析</button><button aria-pressed="false">允许修改</button>
    </div>
    <details><summary>预览任务说明</summary><div></div></details>
    <small role="status"></small>
    <footer><button id="copy-task">复制说明</button><button id="insert-task">插入草稿</button></footer>`
  ui.prepend(button)
  ui.append(panel)

  const $ = selector => panel.querySelector(selector)
  const search = $('input[type=search]')
  const list = $('#project-list')
  const badge = button.querySelector('i')
  const clear = $('#project-clear')
  const status = $('small')
  const preview = $('details div')
  const copy = $('#copy-task')
  const insert = $('#insert-task')
  const modes = panel.querySelectorAll('#project-mode button')
  const indexed = new Map()
  const rows = typeof __BETTERDOTS_PROJECTS__ === 'undefined' ? [] : __BETTERDOTS_PROJECTS__
  for (const row of rows) {
    const path = cleanPath(row.path)
    if (path && typeof row.name === 'string') indexed.set(path, row.name || path.split('/').at(-1))
  }
  let catalog = new Map(indexed)
  const selected = new Set()
  let root, conversation, dot, edit = false, suggesting = false

  function update() {
    const count = selected.size
    if (!count) edit = false
    badge.hidden = !count
    badge.textContent = count
    button.title = count ? '本地项目 · 已选 ' + count + ' 项' : '本地项目'
    clear.disabled = copy.disabled = insert.disabled = !count
    modes[0].setAttribute('aria-pressed', !edit)
    modes[1].setAttribute('aria-pressed', edit)
    modes[1].disabled = !count
    $('summary').textContent = count ? '预览任务说明 · 已选 ' + count + ' 项' : '预览任务说明'
    preview.textContent = panel.hidden ? '' : count ? instruction(selected, edit) : '请先选择项目、文件夹或文件。'
    status.textContent = '只插入路径和要求。发送前请确认 Dot 已连接这台 Mac。'
  }

  function matches(query) {
    const key = query.replace(/^@/, '').toLowerCase()
    return [...catalog].filter(([path, name]) => name.toLowerCase().includes(key) ||
      (!query.startsWith('@') && path.toLowerCase().includes(key)))
  }

  function render() {
    const query = search.value.trim()
    const found = matches(query)
    const path = cleanPath(query)
    if (path && !catalog.has(path)) found.unshift([path, '添加此路径'])
    if (!query) found.sort(([a], [b]) => Number(selected.has(b)) - Number(selected.has(a)))
    const fragment = document.createDocumentFragment()
    for (const [path, name] of found) {
      const label = document.createElement('label')
      label.innerHTML = '<input type="checkbox"><span><b></b><small></small></span>'
      const check = label.querySelector('input')
      check.checked = selected.has(path)
      label.querySelector('b').textContent = name
      label.querySelector('small').textContent = label.title = path
      check.onchange = () => {
        if (!catalog.has(path)) { add([path]); return }
        if (check.checked) selected.add(path)
        else selected.delete(path)
        update()
      }
      fragment.append(label)
    }
    if (!found.length) {
      const hint = document.createElement('small')
      hint.textContent = query ? '没有匹配项。可粘贴以 / 开头的完整路径。' : '选择文件夹或文件，也可以粘贴完整路径后按回车。'
      fragment.append(hint)
    }
    list.replaceChildren(fragment)
    list.scrollTop = 0
    update()
  }

  function add(paths) {
    for (const path of paths) {
      if (!catalog.has(path)) catalog.set(path, path.split('/').at(-1))
      selected.add(path)
    }
    search.value = ''
    render()
  }

  search.oninput = render
  search.onkeydown = event => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    const path = cleanPath(search.value.trim())
    if (path) add([path])
    else if (search.value.trim()) list.querySelector('input')?.click()
  }
  for (const picker of panel.querySelectorAll('input[type=file]')) {
    picker.previousElementSibling.onclick = () => picker.click()
    picker.onchange = () => {
      if (!picker.files.length) return
      try {
        const files = picker.webkitdirectory ? [picker.files[0]] : [...picker.files]
        const paths = files.map(file => cleanPath(pickedPath(file, picker.webkitdirectory)))
        if (!paths.every(Boolean)) throw new Error()
        add(paths)
      } catch {
        status.textContent = '无法取得路径。请在访达中按 ⌥⌘C 复制路径，粘贴到搜索框后按回车。'
      } finally { picker.value = '' }
    }
  }
  clear.onclick = () => { selected.clear(); search.value = ''; render() }
  modes.forEach((mode, i) => { mode.onclick = () => { edit = i === 1; update() } })
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(preview.textContent)
      status.textContent = '说明已复制，可粘贴到 Dot。'
    } catch {
      $('details').open = true
      status.textContent = '复制失败，请选中上方说明手动复制。'
    }
  }
  insert.onclick = () => {
    if (appendDraft(findEditor(root), preview.textContent)) dismiss()
    else status.textContent = '未能插入当前 Dot，请复制说明并粘贴到输入框。'
  }

  // 只提示已有的项目。保留原生 @ 菜单、输入法、回车和发送行为。
  document.addEventListener('input', event => {
    if (event.isComposing || !root?.contains(event.target) || !event.target.closest?.('[data-dot-composer]')) return
    const token = (event.target.value ?? event.target.textContent).match(/(?:^|[^\w.@])(@[^\s@/]+)$/)?.[1]
    if (token && matches(token).length && event.target === findEditor(root)) {
      search.value = token
      suggest()
    } else if (suggesting) dismiss()
  }, { signal })

  return {
    panel, button,
    setPane(container, changed) {
      root = container?.closest('.thread-pane, .messaging-root, main')
      const id = root?.querySelector('[data-above-composer-conversation-id]')?.dataset.aboveComposerConversationId
      const owner = root?.querySelector('[data-dot-composer]')?.dataset.dotComposer
      if (!changed && conversation === id && dot === owner) return false
      conversation = id
      dot = owner
      catalog = new Map(indexed)
      selected.clear()
      return true
    },
    open(focus) {
      suggesting = !focus
      render()
      if (focus) search.focus({preventScroll:true})
    },
    close() {
      suggesting = false
      search.value = ''
      list.replaceChildren()
      $('details').open = false
      edit = false
      update()
    }
  }
}
