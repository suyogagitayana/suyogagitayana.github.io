// Count document loads on the portfolio only, without tracking room navigation.
;(() => {
  if (
    location.origin !== 'https://suyogagitayana.github.io' ||
    !['/', '/index.html'].includes(location.pathname) ||
    navigator.globalPrivacyControl ||
    navigator.doNotTrack === '1'
  )
    return

  const beacon = document.createElement('script')
  beacon.async = true
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  beacon.dataset.cfBeacon = JSON.stringify({
    token: 'e8a3d568fa89467694ed1f8ee907f36d',
    spa: false,
  })
  document.head.append(beacon)
})()
