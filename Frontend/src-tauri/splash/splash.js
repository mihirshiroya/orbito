// Rust owns navigation. The bundled page displays progress or a retry until that handoff.
;(() => {
  const tauri = window.__TAURI__
  const startup = document.querySelector('.orbito-startup')
  const message = document.getElementById('message-text')
  const detail = document.getElementById('detail')
  const retry = document.getElementById('retry')
  let pollTimer
  let handingOff = false

  function showError(text) {
    startup.setAttribute('data-error', '')
    message.textContent = 'Orbito could not start.'
    detail.textContent = text
    detail.hidden = false
    retry.hidden = false
    retry.disabled = false
  }

  function showStarting() {
    startup.removeAttribute('data-error')
    message.textContent = 'Starting your workspace'
    detail.hidden = true
    retry.hidden = true
  }

  async function poll() {
    if (!tauri || handingOff) return
    try {
      const status = await tauri.core.invoke('backend_status')
      if (handingOff) return
      if (status.error && !status.starting) {
        showError(status.error)
        return
      }
    } catch {
      // The IPC endpoint can take a moment to become available.
    }
    if (!handingOff) pollTimer = setTimeout(poll, 1000)
  }

  window.addEventListener('orbito:startup-ready', () => {
    handingOff = true
    clearTimeout(pollTimer)
    startup.setAttribute('data-exiting', '')
    message.textContent = 'Opening your workspace'
    retry.disabled = true
  })

  window.addEventListener('orbito:startup-error', () => {
    handingOff = false
    clearTimeout(pollTimer)
    startup.removeAttribute('data-exiting')
    showError('The workspace could not open. Try starting it again.')
  })

  retry.addEventListener('click', async () => {
    clearTimeout(pollTimer)
    retry.disabled = true
    showStarting()
    try {
      await tauri.core.invoke('restart_backend')
      void poll()
    } catch (error) {
      if (!handingOff) showError(String(error))
    }
  })

  void poll()
})()
