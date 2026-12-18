const toggle = document.querySelector('#enabled')
const status = document.querySelector('#status')

function render(enabled) {
  toggle.checked = enabled
  toggle.disabled = false
  status.textContent = enabled
    ? '已开启。打开有回复的对话，使用页面上方的阅读工具。已打开的旧标签页请刷新一次。'
    : '已暂停，已加载扩展的对话将恢复原样。你的排版偏好仍保留在本机。'
}
chrome.storage.local.get({enabled:true}).then(({enabled}) => render(enabled))
chrome.storage.local.onChanged.addListener(changes => {
  if (changes.enabled) render(changes.enabled.newValue !== false)
})
toggle.addEventListener('change', async () => {
  toggle.disabled = true
  try {
    await chrome.storage.local.set({enabled:toggle.checked})
    render(toggle.checked)
  } catch {
    toggle.checked = !toggle.checked
    toggle.disabled = false
    status.textContent = '设置未保存，请重新打开扩展后再试。'
  }
})
