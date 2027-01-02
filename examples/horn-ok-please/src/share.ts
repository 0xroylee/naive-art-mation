export function shareResults(
  button: HTMLButtonElement,
  status: HTMLElement,
  manual: HTMLTextAreaElement,
  save: HTMLAnchorElement,
) {
  let file: File | undefined
  function clearCard() {
    file = undefined
    if (save.hasAttribute('href')) URL.revokeObjectURL(save.href)
    save.removeAttribute('href')
    save.hidden = true
  }
  function picture(card: HTMLCanvasElement) {
    const id = round
    card.toBlob((blob) => {
      if (id !== round || !blob) return
      file = new File([blob], 'tunak-bus.png', { type: 'image/png' })
      save.href = URL.createObjectURL(blob)
      if (status.textContent) save.hidden = false
    })
  }
  let score = '',
    round = 0
  const link = new URL(location.pathname, location.origin)
  const band = new URLSearchParams(location.search).get('band')
  if (band === 'brass' || band === 'drums') link.searchParams.set('band', band)
  button.addEventListener('click', async () => {
    const current = round
    const text = score + '\n' + link.href
    const done = (s: string) => {
      if (current === round) {
        status.textContent = s
        save.hidden = !file
      }
    }
    if (navigator.share) {
      try {
        const data: ShareData = { title: 'Tunak tunak bus', text: score, url: link.href }
        if (file && navigator.canShare?.({ ...data, files: [file] })) data.files = [file]
        await navigator.share(data)
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      done('Score and link copied')
      return
    } catch {}
    if (current !== round) return
    // LAN previews often lack secure-context APIs.
    manual.value = text
    manual.hidden = false
    manual.focus()
    manual.select()
    manual.setSelectionRange(0, text.length)
    try {
      if (document.execCommand('copy')) {
        manual.hidden = true
        button.focus()
        done('Score and link copied')
        return
      }
    } catch {}
    done('Select and copy the score below')
  })
  function prepare(text: string) {
    clearCard()
    round++
    score = text
    manual.hidden = true
    status.textContent = ''
  }
  return { prepare, picture }
}
