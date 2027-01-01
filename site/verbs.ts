// Six things to try. One verb is chosen at a time and only its panel shows.
// The choice is announced, so the code excerpt and the caption can follow it.
export type Verb = 'animate' | 'dress' | 'move' | 'throw' | 'light' | 'make'

export function bindVerbs() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-verb]')]
  function choose(verb: Verb) {
    const chosen = buttons.find((button) => button.dataset.verb === verb)
    if (!chosen || chosen.disabled) return
    for (const button of buttons) {
      const on = button === chosen
      button.setAttribute('aria-pressed', String(on))
      document.getElementById(button.getAttribute('aria-controls')!)!.hidden = !on
    }
    document.dispatchEvent(new CustomEvent('verb', { detail: verb }))
  }
  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.verb as Verb))

  // A link into the Make panel works from anywhere, and can ask for one prompt.
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href="#make"]')
    if (!link) return
    choose('make')
    const { prompt } = link.dataset
    if (prompt)
      document.querySelector<HTMLButtonElement>('.switcher [aria-controls="' + prompt + '"]')!.click()
  })

  function follow() {
    if (location.hash === '#make' || location.hash === '#get-started') {
      choose('make')
      document.getElementById('make')!.scrollIntoView()
    } else if (location.hash === '#script') document.getElementById('script')!.scrollIntoView()
  }
  window.addEventListener('hashchange', follow)
  choose('animate')
  follow()
  return choose
}
