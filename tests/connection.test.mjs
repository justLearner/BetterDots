import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile, rm, access, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'
import { localProjects, mainPages, validateSession } from '../src/connection.mjs'

const active = {
  session: 'active', codexExe: '/Applications/ChatGPT.app/Contents/MacOS/ChatGPT',
  codexPid: 321, port: 8976
}
test('只接受有效客户端会话，暂停和应用中不会触发自动启用', () => {
  assert.deepEqual(validateSession(active), { exe:active.codexExe, pid:'321', port:8976 })
  for (const change of [{port:10}, {port:70000}, {port:'8976'}, {codexPid:0},
    {codexExe:'/tmp/fake.app'}, {session:'stale'}, {session:'paused'}, {session:'applying'}]) {
    assert.throws(() => validateSession({ ...active, ...change }))
  }
  assert.equal(validateSession({session:'paused'}, true), null)
  assert.equal(validateSession({session:'applying'}, true), null)
})

test('只选择同一回环地址和端口上的主窗口，忽略网页、其他进程及嵌入式标签', () => {
  const target = {type:'page', id:'main_1', url:'app://-/index.html?view=chat',
    webSocketDebuggerUrl:'ws://127.0.0.1:8976/devtools/page/main_1'}
  const extra = [
    { type:'iframe' }, { url:'https://example.invalid/' }, { url:'app://-/settings.html' },
    { webSocketDebuggerUrl:'ws://127.0.0.1:1234/devtools/page/main_1' },
    { webSocketDebuggerUrl:'ws://example.invalid:8976/devtools/page/main_1' },
    { id:'main_2' }, { id:'../main_1' }
  ].map(change => ({...target, ...change}))
  assert.deepEqual(mainPages([null, ...extra, target], active.port), [target])
  assert.deepEqual(mainPages({}, active.port), [])
})

async function sandbox(t) {
  const home = await mkdtemp(join(tmpdir(), 'BetterDots 测试 '))
  t.after(() => rm(home, {recursive:true, force:true}))
  const state = join(home, 'Library/Application Support/CodexDreamSkinStudio')
  await mkdir(state, {recursive:true})
  return { home, state:join(state,'state.json'), env:{...process.env, HOME:home} }
}

test('只读取 Codex 项目名与根路径，索引缺失或不兼容时不创建或修改数据库', {skip:process.platform !== 'darwin'}, async t => {
  const { home } = await sandbox(t)
  const file = join(home, 'state_5.sqlite')
  assert.deepEqual(localProjects(home), [])
  await assert.rejects(access(file), {code:'ENOENT'})
  const sql = query => execFileSync('/usr/bin/sqlite3', [file, query])
  sql("CREATE TABLE projects(id, name, position, metadata); INSERT INTO projects VALUES(1, 'Atlas', 0, 'private')")
  assert.deepEqual(localProjects(home), [])
  sql(`CREATE TABLE project_roots(project_id, path, position);
       INSERT INTO project_roots VALUES(1, '/Work/资料', 1), (1, '/Work/Atlas', 0)`)
  const before = await readFile(file)
  assert.deepEqual(localProjects(home), [{name:'Atlas',path:'/Work/Atlas'},{name:'Atlas',path:'/Work/资料'}])
  assert.deepEqual(await readFile(file), before)
})

test('诊断区分缺失、暂停与无效会话，不输出原始状态或自行安装', async t => {
  const {env, state, home} = await sandbox(t)
  function invoke(mode) {
    const result = spawnSync(process.execPath, ['dots.mjs', mode], {env,encoding:'utf8'})
    const output = result.stdout + result.stderr
    assert.doesNotMatch(output,/DO_NOT_PRINT|Application Support|state.json/)
    return {code:result.status, output}
  }
  assert.match(invoke('--doctor').output,/未找到 Dream Skin 会话/)
  assert.equal(invoke('--auto').code,0)
  await writeFile(state, '{"session":"paused","note":"DO_NOT_PRINT"}')
  const paused = invoke('--doctor')
  assert.equal(paused.code,1)
  assert.match(paused.output,/自动启用：未配置/)
  assert.match(paused.output,/已暂停/)
  assert.equal(invoke('--auto').code,0)
  await writeFile(state,'DO_NOT_PRINT')
  assert.match(invoke('--status').output,/无法读取/)
  await assert.rejects(access(join(home, 'Library/LaunchAgents/local.betterdots.reader.plist')), {code:'ENOENT'})
})

test('隔离安装、覆盖升级、卸载仅清理本插件文件，不操作系统服务', {skip:process.platform !== 'darwin'}, async t => {
  const {env, home} = await sandbox(t)
  const project = join(home,'应用 副本')
  const dest = join(home,'Library/Application Support/BetterDots')
  const plist = join(home,'Library/LaunchAgents/local.betterdots.reader.plist')
  for (const dir of ['scripts','dist','src']) await mkdir(join(project,dir),{recursive:true})
  for (const file of ['scripts/runtime.zsh','dist/reader.js','dist/THIRD-PARTY-NOTICES.txt','src/connection.mjs','dots.mjs','package.json','LICENSE']) {
    await copyFile(file, join(project,file))
  }
  const invoke = async file => {
    // 仅运行临时副本。以空操作替换服务管理命令，保留原生 plutil 和文件操作。
    const script = (await readFile(file,'utf8')).replaceAll('/bin/launchctl','/usr/bin/true')
    assert.doesNotMatch(script,/launchctl/)
    await writeFile(join(project,file),script)
    return spawnSync('/bin/zsh',['-f',join(project,file)],{env,encoding:'utf8'})
  }
  for (let i=0;i<2;i++) {
    const install = await invoke('自动启用.command')
    assert.equal(install.status,0,install.stderr + install.stdout)
    const data = JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plist]))
    assert.equal(data.Label,'local.betterdots.reader')
    assert.deepEqual(data.ProgramArguments.slice(1),[join(dest,'dots.mjs'),'--auto'])
    execFileSync(data.ProgramArguments[0], data.ProgramArguments.slice(1), {env})
  }
  await writeFile(join(dest,'我的笔记.txt'),'保留')
  const close = await invoke('关闭阅读.command')
  assert.match(close.stdout,/已取消自动启用/)
  assert.match(close.stderr,/未找到 Dream Skin 会话/)
  for (const file of [plist, join(dest,'dots.mjs'),join(dest,'src/connection.mjs'),join(dest,'dist/reader.js')]) {
    await assert.rejects(access(file), {code:'ENOENT'})
  }
  assert.equal(await readFile(join(dest,'我的笔记.txt'),'utf8'),'保留')
})
