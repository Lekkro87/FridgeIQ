// Hell/Dunkel schon vor dem ersten Zeichnen setzen (kein Aufblitzen).
// Als eigene Datei, weil die Sicherheitsregeln (CSP) kein Inline-Skript erlauben.
(function () {
  try {
    var m = localStorage.getItem('fridgeiq-theme')
    var dark = m === 'dunkel' || (m !== 'hell' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    if (dark) {
      document.documentElement.classList.add('dark')
      document.querySelector('meta[name="theme-color"]').setAttribute('content', '#17694A')
    }
  } catch (e) {}
})()
