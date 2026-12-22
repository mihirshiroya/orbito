// Prototype behaviour only: tabs, sheets, form states and links between screens. No app logic or network calls.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector)
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
  let returnFocus = null

  function go(href) {
    if (href.startsWith('#')) return apply(href.slice(1))
    if (window.orbito.embedded) parent.postMessage({ orbito: 'go', href }, '*')
    else location.href = href
  }

  function openSheet(id) {
    const sheet = document.getElementById(id)
    if (!sheet?.classList.contains('scrim')) return false
    closeSheets(false)
    returnFocus = document.activeElement
    sheet.classList.add('open')
    sheet.inert = false
    const target = $('[data-autofocus]', sheet) || $('[role]', sheet)
    setTimeout(() => target?.focus({ preventScroll: true }), 40)
    return true
  }

  function closeSheets(restore = true) {
    $$('.scrim.open').forEach((sheet) => {
      sheet.classList.remove('open')
      sheet.inert = true
    })
    if (restore) returnFocus?.focus?.({ preventScroll: true })
  }

  function setView(name) {
    $$('[data-view]').forEach((el) => { el.hidden = !el.dataset.view.split(' ').includes(name) })
  }

  function selectTab(tab) {
    const group = tab.closest('[data-tabs]')
    $$('[data-tab]', group).forEach((item) => {
      const active = item === tab
      item.setAttribute('aria-selected', active)
      item.tabIndex = active ? 0 : -1
    })
    $$(`[data-pane-of="${group.dataset.tabs}"]`).forEach((pane) => {
      pane.hidden = !pane.dataset.pane.split(' ').includes(tab.dataset.tab)
    })
    tab.scrollIntoView({ block: 'nearest', inline: 'center' })
  }

  // A state is a view, tab or sheet name. Join several with commas: "week,task-actions".
  function apply(state) {
    for (const name of (state || '').split(',').filter(Boolean)) {
      if (openSheet(name)) continue
      const tab = $(`[data-tab="${name}"]`)
      if (tab) selectTab(tab)
      else if ($$('[data-view]').some((el) => el.dataset.view.split(' ').includes(name))) {
        closeSheets(false)
        setView(name)
        scrollTo(0, 0)
      }
    }
  }

  function toast(message, tone = 'ok') {
    const box = $('.toast')
    const [title, text = ''] = message.split('|')
    $('[data-toast-title]', box).textContent = title
    $('[data-toast-text]', box).textContent = text
    $('[data-toast-dot]', box).style.background = `var(--${tone})`
    box.classList.add('open')
    clearTimeout(toast.timer)
    toast.timer = setTimeout(() => box.classList.remove('open'), 3600)
  }

  const checks = {
    required: (value) => value.trim() !== '',
    email: (value) => /^\S+@\S+\.\S+$/.test(value),
    min8: (value) => value.length >= 8,
    name: (value) => /^[a-zA-Z\s]{2,50}$/.test(value),
    match: (value, form) => value === $('[data-password]', form)?.value,
  }

  function validate(form) {
    let first = null
    $$('[data-rules]', form).forEach((input) => {
      const failed = input.dataset.rules.split(';').map((rule) => rule.split('|')).find(([key]) => !checks[key](input.value, form))
      input.setAttribute('aria-invalid', Boolean(failed))
      const note = document.getElementById(input.id + '-note')
      if (note) {
        note.dataset.help ??= note.textContent
        note.textContent = failed ? failed[1] : note.dataset.help
        note.classList.toggle('text-bad', Boolean(failed))
      }
      if (failed) first ??= input
    })
    first?.focus()
    return !first
  }

  document.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = event.target
    if (!validate(form)) return
    const button = $('[type="submit"]', form)
    const label = button?.innerHTML
    if (button) {
      button.disabled = true
      if (button.dataset.busy) button.textContent = button.dataset.busy
    }
    setTimeout(() => {
      if (button) { button.disabled = false; button.innerHTML = label }
      if (form.closest('.scrim')) closeSheets()
      if (form.dataset.toast) toast(form.dataset.toast)
      if (form.dataset.next) go(form.dataset.next)
    }, 650)
  })

  document.addEventListener('click', (event) => {
    const at = (selector) => event.target.closest(selector)
    if (event.target.classList.contains('scrim')) return closeSheets()

    const toggle = at('[data-toggle]')
    if (toggle) {
      const key = toggle.dataset.toggle
      const next = toggle.getAttribute(key) !== 'true'
      if (toggle.dataset.single) $$(`[data-single="${toggle.dataset.single}"]`).forEach((el) => el.setAttribute(key, 'false'))
      toggle.setAttribute(key, toggle.dataset.single ? 'true' : next)
      if (toggle.dataset.on) $('[data-label]', toggle.parentElement).textContent = next ? toggle.dataset.on : toggle.dataset.off
    }

    const theme = at('[data-theme]')
    if (theme) {
      const dark = theme.dataset.theme === 'toggle' ? !document.documentElement.classList.contains('dark') : theme.dataset.theme === 'dark'
      document.documentElement.classList.toggle('dark', dark)
      if (window.orbito.embedded) parent.postMessage({ orbito: 'theme', theme: dark ? 'dark' : 'light' }, '*')
      else try { localStorage.setItem('orbito-theme', dark ? 'dark' : 'light') } catch {}
    }

    const reveal = at('[data-reveal]')
    if (reveal) {
      const input = document.getElementById(reveal.dataset.reveal)
      input.type = input.type === 'password' ? 'text' : 'password'
      reveal.setAttribute('aria-pressed', input.type === 'text')
    }

    const tab = at('[data-tab]')
    if (tab) selectTab(tab)
    if (at('[data-close]')) closeSheets()
    const opener = at('[data-open]')
    if (opener) openSheet(opener.dataset.open)
    const note = at('[data-say]')
    if (note) toast(note.dataset.say, note.dataset.tone)

    const link = at('a[href], [data-go]')
    if (link && !link.hasAttribute('target')) {
      event.preventDefault()
      go(link.dataset.go || link.getAttribute('href'))
    }
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSheets()
    if (event.key === 'Tab') {
      const sheet = $('.scrim.open')
      if (!sheet) return
      const items = $$('a[href], button:not(:disabled), input, select, textarea', sheet).filter((el) => el.offsetParent)
      const edge = event.shiftKey ? items[0] : items.at(-1)
      if (document.activeElement === edge) {
        event.preventDefault()
        ;(event.shiftKey ? items.at(-1) : items[0])?.focus()
      }
    }
    const tab = event.target.closest?.('[data-tab]')
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (tab && step) {
      const tabs = $$('[data-tab]', tab.closest('[data-tabs]'))
      const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length]
      selectTab(next)
      next.focus()
    }
  })

  document.addEventListener('input', (event) => {
    const input = event.target
    if (input.type === 'range') {
      input.style.setProperty('--v', input.value + '%')
      const out = document.getElementById(input.id + '-value')
      if (out) out.textContent = input.value + '%'
    }
    if (input.dataset.filter) {
      const query = input.value.trim().toLowerCase()
      let shown = 0
      $$(input.dataset.filter).forEach((el) => {
        el.hidden = !el.textContent.toLowerCase().includes(query)
        shown += Number(!el.hidden)
      })
      const empty = document.getElementById(input.dataset.empty)
      if (empty) empty.hidden = shown > 0
    }
  })

  const clocks = $$('[data-clock]').map((el) => ({ el, left: Number(el.dataset.clock) }))
  setInterval(() => clocks.forEach((clock) => {
    clock.left = Math.max(0, clock.left - 1)
    clock.el.textContent = `${String(Math.floor(clock.left / 60)).padStart(2, '0')}:${String(clock.left % 60).padStart(2, '0')}`
  }), 1000)

  $$('.scrim').forEach((sheet) => { sheet.inert = true })
  setView('default')
  apply(window.orbito.state)
  addEventListener('hashchange', () => apply(location.hash.slice(1)))
})()
