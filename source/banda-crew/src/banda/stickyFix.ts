/**
 * Safari places `position: sticky; bottom: 0` too high inside a scroll box that is drawn scaled down (transform: scale): it takes the
 * box's scaled height for its real one. The framed phone is scaled to fit the window, so there the bars at the bottom of a page
 * (Find matching groups, the ticket pay bar, a group's actions) floated over the middle of it. One test at the start tells whether this
 * browser does that; if so, crew.css lowers those bars by the missing part. On a phone (scale 1) nothing changes.
 */
function floats() {
  const t = document.createElement('div')
  t.style.cssText = 'position:absolute;left:-999px;top:0;width:100px;transform:scale(.5);transform-origin:0 0;visibility:hidden'
  t.innerHTML = '<div style="height:100px;overflow:auto"><div style="height:400px;display:flex;flex-direction:column"><i style="margin-top:auto;height:10px;position:sticky;bottom:0"></i></div></div>'
  document.body.appendChild(t)
  const box = t.firstElementChild!.getBoundingClientRect(), bar = t.querySelector('i')!.getBoundingClientRect()
  t.remove()
  return box.bottom - bar.bottom > 5
}
if (floats()) {
  let seen: Element | null = null
  const ro = new ResizeObserver(() => { if (seen) document.documentElement.style.setProperty('--screen-h', `${(seen as HTMLElement).clientHeight}px`) })
  const W = window as unknown as { V10_EXT?: { list: unknown[] } }
  ;(W.V10_EXT = W.V10_EXT || { list: [] }).list.push({
    id: 'sticky-fix',
    afterPaint() {
      const el = document.querySelector('.banda-app .screen')
      if (el === seen) return
      ro.disconnect(); seen = el; if (el) ro.observe(el)
    },
  })
}
