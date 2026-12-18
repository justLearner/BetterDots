import { readFile, access } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { windows, run, scriptFor, localProjects } from './src/connection.mjs'

const label = 'local.betterdots.reader'
const agent = join(homedir(), 'Library/LaunchAgents', label + '.plist')
const installed = join(homedir(), 'Library/Application Support/BetterDots/package.json')
const bundleFile = new URL('./dist/reader.js', import.meta.url)
const mode = process.argv[2] ?? '--on'
const { version } = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))

async function autoStatus() {
  if (!existsSync(agent)) return '未配置'
  let saved
  try { saved = JSON.parse(await readFile(installed, 'utf8')).version } catch {}
  if (!saved) return '文件不完整，请重新运行「自动启用.command」'
  try {
    execFileSync('/bin/launchctl', ['print','gui/' + process.getuid() + '/' + label], {stdio:'ignore', timeout:3000})
  } catch { return '配置存在，服务未加载，请重新运行「自动启用.command」' }
  return saved === version ? '已注册 · ' + version : '副本版本不同，请重新运行「自动启用.command」更新'
}

async function main() {
  if (!['--on', '--off', '--status', '--auto', '--doctor'].includes(mode) || process.argv.length > 3) {
    throw new Error('用法：node dots.mjs [--on|--off|--status|--doctor|--auto]')
  }
  const auto = mode === '--auto'
  const inspect = mode === '--doctor' || mode === '--status'
  if (inspect) {
    console.log('BetterDots ' + version + ' · Node ' + process.versions.node)
    console.log('自动启用：' + await autoStatus())
  }
  if (mode !== '--off' && mode !== '--status') {
    try { await access(bundleFile) } catch {
      throw new Error('缺少 dist/reader.js。请解压完整发布包，源码用户请运行 npm ci 和 npm run build。')
    }
    if (mode === '--doctor') console.log('阅读器文件：已找到')
  }
  const pages = await windows(auto)
  if (auto && !pages.length) return
  const script = mode === '--on' || auto
    ? scriptFor(mode, version, await readFile(bundleFile, 'utf8'), localProjects())
    : scriptFor(mode, version)
  const results = await Promise.allSettled(pages.map(page => run(page, script)))
  const failed = results.filter(r => r.status === 'rejected')
  const ready = results.filter(r => r.status === 'fulfilled' && r.value !== null)
  if (!ready.length) throw failed[0]?.reason || new Error('未找到已加载的主窗口。请打开客户端主窗口后重试。')
  for (const [index, { value: status }] of ready.entries()) {
    const prefix = '窗口 ' + (index + 1) + '：'
    if (!status) {
      console.log(prefix + (mode === '--off' ? '已恢复默认排版' : '未启用。双击「启用阅读.command」即可开启。'))
      continue
    }
    const current = status.version === version ? version : '其他版本，请重新启用'
    console.log(prefix + '已启用（' + current + '） · 可见 ' + status.visible + ' 组 Dot 回复。')
    if (mode === '--doctor' && !status.replies) console.log('请打开已有文字回复的 Dot 会话，检查右上角是否出现排版入口。')
  }
  if (mode === '--on') console.log('打开 Dot 会话，点击右上角的本地项目、会话目录或「Aa 排版」。')
  if (failed.length) throw new Error('另有 ' + failed.length + ' 个窗口未完成操作。' + failed[0].reason.message)
}

main().catch(error => {
  if (mode === '--doctor' || mode === '--status') console.error('窗口状态未完全确认。')
  console.error(error.code || error.name === 'TypeError' ? '操作失败。请检查发布包是否完整及客户端是否运行。' : error.message)
  if (mode === '--off') console.error('若仍有排版残留，完全退出客户端即可还原。')
  process.exitCode = 1
})
