import { build } from 'esbuild'
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises'

const { version } = JSON.parse(await readFile('package.json', 'utf8'))
async function bundle(entry, dir, filename, version) {
  const outfile = dir + '/' + filename
  const { metafile } = await build({
    entryPoints: [entry], bundle: true, minify: true,
    target: 'chrome140', loader: { '.css': 'text' }, metafile: true,
    outfile, define: { __BETTERDOTS_VERSION__: JSON.stringify(version) },
    legalComments: 'eof'
  })

  // 由实际进入阅读器的模块生成声明，开发工具和仅在 Node 下使用的依赖不打包。
  const dependencies = new Set()
  for (const name of Object.keys(metafile.outputs[outfile].inputs)) {
    const folder = name.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]
    if (folder) dependencies.add(folder)
  }
  const notices = []
  for (const folder of [...dependencies].sort()) {
    const pkg = JSON.parse(await readFile(folder + '/package.json', 'utf8'))
    const license = (await readdir(folder)).find(name => /^licen[cs]e([.-].*)?$/i.test(name))
    if (!license) throw new Error('缺少依赖许可证 ' + pkg.name)
    notices.push(pkg.name + ' ' + pkg.version + ' (' + pkg.license + ')\n\n' +
      (await readFile(folder + '/' + license, 'utf8')).trim())
  }
  await writeFile(dir + '/THIRD-PARTY-NOTICES.txt', notices.join('\n\n---\n\n') + '\n')
  console.log(outfile + ' ' + version + ' · ' + notices.length + ' 项第三方声明')
}

if (!process.argv.includes('--web')) await bundle('src/dots.js', 'dist', 'reader.js', version)
const manifest = JSON.parse(await readFile('web/manifest.json', 'utf8'))
const target = 'dist/web'
await bundle('web/content.js', target, 'content.js', manifest.version)
for (const name of ['manifest.json','popup.html','popup.js','popup.css', ...Object.values(manifest.icons)]) {
  await copyFile('web/' + name, target + '/' + name)
}
await copyFile('LICENSE', target + '/LICENSE')
