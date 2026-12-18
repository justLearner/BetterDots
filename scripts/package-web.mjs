import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const cwd = resolve('dist/web')
const manifest = JSON.parse(await readFile(join(cwd,'manifest.json'),'utf8'))
const name = 'BetterDots-Web-' + manifest.version + '.zip'
const files = [
  'manifest.json', 'content.js', 'popup.html', 'popup.css', 'popup.js',
  ...Object.values(manifest.icons), 'LICENSE', 'THIRD-PARTY-NOTICES.txt'
].sort()
const temp = await mkdtemp(join(tmpdir(),'BetterDots-Web-'))
try {
  const archive = join(temp, name)
  execFileSync('zip', ['-Xq',archive,...files], {cwd})
  // 浏览器要求 manifest.json 在扩展根目录。禁止夹带本机加载脚本或个人文件。
  const contents = execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n')
  assert.deepEqual(contents.sort(), files)
  execFileSync('unzip',['-tq',archive])
  const bytes = await readFile(archive)
  const sum = createHash('sha256').update(bytes).digest('hex')
  await mkdir('release',{recursive:true})
  await writeFile(join('release',name), bytes)
  await writeFile(join('release',name + '.sha256'), sum + '  ' + name + '\n')
  console.log('Web 扩展校验通过 · ' + files.length + ' 个文件 · release/' + name)
} finally {
  await rm(temp, {recursive:true, force:true})
}
