// 仅以原消息里的标题和段落为跳转目标。目录不创建正文副本。
export function sectionsFor(parts) {
  const labels = el => el.textContent.trim().replace(/\s+/g, ' ')
  const blocks = parts.flatMap(part => [...part.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,betterdots-preview')])
    .flatMap(el => el.localName === 'betterdots-preview'
      ? [...(el.shadowRoot?.querySelectorAll('.markdown :is(h1,h2,h3,h4,h5,h6)') || [])] : [el])
    .filter(el => !el.closest('pre,table,blockquote,figure,[hidden],[data-betterdots-source],[data-dot-request-card],[data-markdown-copy="exclude"]') &&
      !el.parentElement.closest('li') && labels(el))
  const headings = blocks.filter(el => {
    if (/^H[1-6]$/.test(el.tagName)) return true
    if (el.tagName !== 'P') return false
    const strong = el.querySelector('strong,b')
    return strong && labels(el).length <= 54 && labels(el).replace(/[：:]$/, '') === labels(strong).replace(/[：:]$/, '')
  })
  if (headings.length > 1) {
    const levels = headings.map(el => Number(el.tagName[1]) || 2)
    const min = Math.min(...levels)
    return headings.map((el, i) => ({ el, label: labels(el), depth: Math.min(2, levels[i] - min) }))
  }

  // 短消息不加目录。没有标题的长回复用段首作导航，避免每一行都变成目录项。
  const length = blocks.reduce((n, el) => n + labels(el).length, 0)
  if (length < 440 || blocks.length < 2) return []
  const step = Math.ceil(blocks.length / 9)
  return blocks.filter((el, i) => i % step === 0).map(el => {
    const chars = Array.from(labels(el))
    return { el, depth: 0, label: chars.length > 19 ? chars.slice(0, 18).join('') + '…' : chars.join('') }
  })
}
