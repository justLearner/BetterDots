import { mkdir, mkdtemp, readFile, writeFile, copyFile, readdir, stat, rm, chmod } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

if (process.platform !== 'darwin') throw new Error('请在 macOS 上生成发布包。')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const name = 'BetterDots-' + version + '-macOS'
const files = [
  'README.md', 'CONTRIBUTING.md', 'LICENSE', 'package.json', 'dots.mjs', 'demo.html',
  'src/connection.mjs', 'scripts/runtime.zsh', 'dist/reader.js', 'dist/THIRD-PARTY-NOTICES.txt',
  '启用阅读.command', '检查状态.command', '关闭阅读.command', '自动启用.command',
  'preview/web.png', 'preview/demo.png', 'preview/navigation.png', 'preview/presets.png', 'preview/formats-dark.png',
  'preview/projects.png', 'preview/mint.png', 'preview/mint-dark.png', 'preview/echo.png',
  'preview/echo-dark.png', 'preview/dusk.png', 'preview/dusk-dark.png'
]
const temp = await mkdtemp(join(tmpdir(), 'BetterDots '))
const staged = join(temp, name)
const unpacked = join(temp, '解压 测试')
const archive = join(temp, name + '.zip')

try {
  for (const file of files) {
    const to = join(staged, file)
    await mkdir(dirname(to), { recursive:true })
    await copyFile(file, to)
    await chmod(to, file.endsWith('.command') ? 0o755 : 0o644)
  }
  execFileSync('/usr/bin/ditto', ['-c','-k','--norsrc','--noextattr','--keepParent',staged,archive])
  execFileSync('/usr/bin/ditto', ['-x','-k',archive,unpacked])
  const root = join(unpacked, name)
  assert.deepEqual(await readdir(unpacked), [name])
  const unpackedFiles = []
  for (const rel of await readdir(root, { recursive:true })) {
    const file = join(root, rel)
    const meta = await stat(file)
    if (meta.isDirectory()) continue
    unpackedFiles.push(rel)
    if (file.endsWith('.command')) assert.ok(meta.mode & 0o111, '解压后缺少执行权限')
    if (/\.(command|zsh)$/.test(file)) execFileSync('/bin/zsh', ['-n',file])
    assert.ok((await readFile(file)).equals(await readFile(rel)), rel + ' 内容不一致')
  }
  assert.deepEqual(unpackedFiles.sort(), files.sort())
  // 使用空的临时用户目录，验证解压后的程序不依赖 node_modules，不连接真实客户端。
  const home = join(temp, '空白账户')
  await mkdir(home)
  const env = { ...process.env, HOME:home }
  execFileSync(process.execPath, [join(root, 'dots.mjs'), '--auto'], { cwd:temp, env })
  const output = resolve('release', name + '.zip')
  const hash = createHash('sha256').update(await readFile(archive)).digest('hex')
  await mkdir(dirname(output), { recursive:true })
  await copyFile(archive, output)
  await writeFile(output + '.sha256', hash + '  ' + name + '.zip\n')
  console.log('解压核验通过 · ' + files.length + ' 个文件 · release/' + name + '.zip')
} finally {
  await rm(temp, { recursive:true, force:true })
}
