import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const stateFile = join(homedir(), 'Library/Application Support/CodexDreamSkinStudio/state.json')
const clients = ['/Applications', join(homedir(), 'Applications')].flatMap(root =>
  ['ChatGPT', 'Codex'].map(name => root + '/' + name + '.app/Contents/MacOS/' + name))

// 只复用 Dream Skin 已建立的会话。状态路径、进程和监听地址必须彼此吻合。
export function validateSession(state, auto = false) {
  if (auto && state?.session !== 'active') return null
  if (state?.session === 'paused') throw new Error('Dream Skin 已暂停。请在 Dream Skin 中重新应用主题，等主窗口打开后再启用阅读。')
  if (state?.session === 'applying') throw new Error('Dream Skin 正在应用主题。请等主窗口打开后再试。')
  if (state?.session !== 'active') throw new Error('Dream Skin 会话未激活。请通过 Dream Skin 打开客户端。')
  const { port, codexPid, codexExe } = state
  if (!clients.includes(codexExe) || !Number.isInteger(port) || port < 1024 || port > 65535 ||
      !Number.isSafeInteger(codexPid) || codexPid <= 0) {
    throw new Error('Dream Skin 状态无效或客户端路径不受支持。请检查安装位置后重新应用主题。')
  }
  return { port, pid: String(codexPid), exe: codexExe }
}

export function mainPages(pages, port) {
  if (!Array.isArray(pages)) return []
  return pages.filter(page => page?.type === 'page' && typeof page.url === 'string' &&
    page.url.split(/[?#]/)[0] === 'app://-/index.html' && typeof page.id === 'string' &&
    /^[a-zA-Z0-9_-]+$/.test(page.id) &&
    page.webSocketDebuggerUrl === 'ws://127.0.0.1:' + port + '/devtools/page/' + page.id)
}

export async function windows(auto) {
  let state
  try {
    state = JSON.parse(await readFile(stateFile, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      if (auto) return []
      throw new Error('未找到 Dream Skin 会话。请先安装 Codex Dream Skin 并应用一次主题。')
    }
    throw new Error('无法读取 Dream Skin 状态文件。请重新应用主题。')
  }
  const session = validateSession(state, auto)
  if (!session) return []
  const { port, pid, exe } = session
  const read = (tool, args) => execFileSync(tool, args, {
    encoding:'utf8', stdio:['ignore','pipe','ignore'], timeout:3000
  })
  try {
    if (read('/bin/ps', ['-p', pid, '-o', 'comm=']).trim() !== exe) throw new Error()
    const sockets = read('/usr/sbin/lsof', ['-nP','-a','-p',pid,'-iTCP:' + port,'-sTCP:LISTEN','-Fn'])
    const listeners = sockets.split('\n').filter(line => line.startsWith('n'))
    if (!listeners.length || !listeners.every(line => line === 'n127.0.0.1:' + port)) throw new Error()
  } catch {
    throw new Error('无法核实客户端进程或本机监听地址。请通过 Dream Skin 重新打开客户端。')
  }
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/json/list', {
      signal: AbortSignal.timeout(3000), redirect:'error'
    })
    if (!response.ok) throw new Error()
    return mainPages(await response.json(), port)
  } catch {
    throw new Error('客户端接口暂不可用。请等待启动完成后重试。')
  }
}

export function run(page, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl)
    const timer = setTimeout(() => fail('连接客户端超时。'), 6000)
    function fail(message) {
      clearTimeout(timer)
      reject(new Error(message))
      ws.close()
    }
    ws.onopen = () => ws.send(JSON.stringify({
      id: 1, method:'Runtime.evaluate', params:{ expression, returnByValue:true }
    }))
    ws.onmessage = event => {
      let message
      try { message = JSON.parse(event.data) } catch { return fail('客户端响应无效。') }
      if (message?.id !== 1) return
      if (message.error || message.result?.exceptionDetails || !message.result?.result) {
        return fail('窗口执行失败。请检查客户端与阅读器的兼容性。')
      }
      clearTimeout(timer)
      resolve(message.result.result.value)
      ws.close()
    }
    ws.onerror = () => fail('无法连接当前客户端。')
    ws.onclose = () => { clearTimeout(timer); reject(new Error('客户端窗口已关闭。')) }
  })
}

// 只读本机项目索引，不查会话或打开项目文件。旧版客户端没有此表时仍可手动选择。
export function localProjects(home = process.env.CODEX_HOME || join(homedir(), '.codex')) {
  const database = join(home, 'state_5.sqlite')
  try {
    const rows = execFileSync('/usr/bin/sqlite3', ['-readonly', '-json', database,
      `SELECT p.name, r.path FROM projects p JOIN project_roots r ON p.id = r.project_id
       ORDER BY p.position, r.position`],
      { encoding:'utf8', stdio:['ignore','pipe','ignore'], timeout:2000 })
    return JSON.parse(rows || '[]')
  } catch {
    return []
  }
}

export function scriptFor(mode, version, bundle = '', projects = []) {
  const install = `const __BETTERDOTS_PROJECTS__ = ${JSON.stringify(projects)};\n${bundle}\nreturn document.querySelector('betterdots-reader').status()`
  const read = 'return previous?.status() ?? false'
  const action = {
    '--status': read, '--doctor': read,
    '--off': 'previous?.dispose(); return false',
    '--on': `previous?.dispose(); ${install}`,
    '--auto': `if (previous?.status().version === ${JSON.stringify(version)}) return previous.status(); previous?.dispose(); ${install}`
  }[mode]
  return `(() => {
    if (location.protocol !== 'app:' || location.host !== '-' || location.pathname !== '/index.html' ||
        !document.querySelector('[data-app-shell-frame], main[data-app-shell-main-surface]')) return null
    const previous = document.querySelector('betterdots-reader')
    ${action}
  })()`
}
