// Icons share a 24-unit grid and use the current control colour.
const paths = {
  motion: 'M8 3H5Q3 3 3 5V8 M16 3H19Q21 3 21 5V8 M21 16V19Q21 21 19 21H16 M8 21H5Q3 21 3 19V16 M15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9Z M7 17C7 13 17 13 17 17',
  grain: 'M3 4h.4 M11.8 4h.4 M20.6 4h.4 M7.4 8h.4 M16.2 8h.4 M3 12h.4 M11.8 12h.4 M20.6 12h.4 M7.4 16h.4 M16.2 16h.4 M3 20h.4 M11.8 20h.4 M20.6 20h.4',
  cube: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  layers: 'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  material: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M6.5 10a6 6 0 0 1 4.3-3.8 M19 13a8 8 0 0 1-6 6',
  accessories: 'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M17.5 3v7M14 6.5h7 M3 17.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0 M14 15a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z',
  zipper: 'M6 2v20M18 2v20M10 3h4l1 7H9z M12 6v1 M6 13h6M12 15h6M6 17h6M12 19h6M6 21h6',
  eye: 'M1.5 12Q5.5 4.8 12 4.8T22.5 12Q18.5 19.2 12 19.2T1.5 12Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
  spin: 'M12 2v7m0 6v7 M6 8C-1 10 0 16 12 16c14 0 14-9 0-9 M8.7 13l3.3 3-3.3 3',
  reset: 'M3.4 4.4v5.2h5.2 M3.6 9.5a8.7 8.7 0 1 1 .5 6.3',
  mesh: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l18 10M21 7 3 17M12 2v20 M3 7h18l-9 15z',
  hood: 'M3 6 4 2l5 4h6l5-4 1 4v9l-6 6H9l-6-6z M7 11l2 1m8-1-2 1m-4 5h2',
  head: 'M4 21v-2c0-2.5 4-4 8-4s8 1.5 8 4v2 M7.6 7.3a4.4 4.9 0 1 0 8.8 0 4.4 4.9 0 1 0-8.8 0',
  ears: 'M3 17V4l6 6q3-1 6 0l6-6v13 M3 21h18',
  insert: 'M2 12Q6 5 12 5T22 12Q18 19 12 19T2 12Z M7 12h.1 M12 12h.1 M17 12h.1 M9.5 9h.1 M14.5 9h.1 M9.5 15h.1 M14.5 15h.1',
  opacity: 'M15.5 9.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0 M21.5 14.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0',
  paint: 'M14.6 15.2c-1.5-2 1.5-3.3 4.4-3.3 4.3 0 3.2-9.3-6.8-9.3C6.5 2.6 2 6.5 2 12s4.6 9.4 10.4 9.4c4 0 4.5-3 2.2-6.2z M6 13h.5 M7.5 8.9H8 M11.6 6.6h.5 M16 7.6h.5',
  paper: 'M5 2h9l5 5v15H5z M14 2v5h5 M8.5 12h7 M8.5 16h4',
  mouse: 'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0z M12 6v4',
  download: 'M12 3v11m-4.5-4 4.5 4.5 4.5-4.5 M3.5 14v4a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4',
  chevron: 'M6 9l6 6 6-6',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18 18 6'
}

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
}

export function setPressed(button, pressed) {
  button.classList.toggle('active', pressed)
  button.setAttribute('aria-pressed', String(pressed))
}

// A single disclosure can be open. Keep the controls next to their triggers
// in tab order so keyboard users can move in and out without a focus trap.
let openTool = null
export function closePanel(restoreFocus = false) {
  if (!openTool) return
  const trigger = openTool.querySelector('.trigger')
  trigger.setAttribute('aria-expanded', 'false')
  openTool.querySelector('.panel').hidden = true
  openTool = null
  if (restoreFocus) trigger.focus({preventScroll:true})
}

export function setupToolbar() {
  for (const zoom of document.querySelectorAll('.zoom')) {
    zoom.innerHTML = `<button data-zoom="out" aria-label="缩小">${icon('minus')}</button>
      <output aria-label="缩放比例" aria-live="off">100%</output>
      <button data-zoom="in" aria-label="放大">${icon('plus')}</button>`
  }
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  }
  for (const link of document.querySelectorAll('#downloads a')) {
    link.insertAdjacentHTML('beforeend', icon('download'))
    link.onclick = () => closePanel(true)
  }
  for (const tool of document.querySelectorAll('.tool')) {
    const trigger = tool.querySelector('.trigger')
    const panel = tool.querySelector('.panel')
    const close = document.createElement('button')
    close.className = 'close'
    close.setAttribute('aria-label', '关闭')
    close.innerHTML = icon('close')
    close.onclick = () => closePanel(true)
    panel.querySelector('h2').append(close)
    trigger.onclick = () => {
      const wasOpen = openTool === tool
      closePanel()
      if (wasOpen) return
      panel.hidden = false
      panel.scrollTop = 0
      trigger.setAttribute('aria-expanded', 'true')
      openTool = tool
    }
  }
  function dismissOutside(event) {
    if (openTool && !openTool.contains(event.target)) closePanel()
  }
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePanel(true)
  })
}
