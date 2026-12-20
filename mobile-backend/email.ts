const icloudDomains = new Set(['icloud.com', 'me.com'])
const yahooDomains = new Set([
  'rocketmail.com',
  'yahoo.ca',
  'yahoo.co.uk',
  'yahoo.com',
  'yahoo.de',
  'yahoo.fr',
  'yahoo.in',
  'yahoo.it',
  'ymail.com',
])
const yandexDomains = new Set([
  'ya.ru',
  'yandex.by',
  'yandex.com',
  'yandex.kz',
  'yandex.ru',
  'yandex.ua',
  'yandex.com.tr',
])
const outlookDomains = new Set([
  'hotmail.at',
  'hotmail.be',
  'hotmail.ca',
  'hotmail.cl',
  'hotmail.co.il',
  'hotmail.co.nz',
  'hotmail.co.th',
  'hotmail.co.uk',
  'hotmail.com',
  'hotmail.com.ar',
  'hotmail.com.au',
  'hotmail.com.br',
  'hotmail.com.gr',
  'hotmail.com.mx',
  'hotmail.com.pe',
  'hotmail.com.tr',
  'hotmail.com.vn',
  'hotmail.cz',
  'hotmail.de',
  'hotmail.dk',
  'hotmail.es',
  'hotmail.fr',
  'hotmail.hu',
  'hotmail.id',
  'hotmail.ie',
  'hotmail.in',
  'hotmail.it',
  'hotmail.jp',
  'hotmail.kr',
  'hotmail.lv',
  'hotmail.my',
  'hotmail.ph',
  'hotmail.pt',
  'hotmail.sa',
  'hotmail.sg',
  'hotmail.sk',
  'live.be',
  'live.co.uk',
  'live.com',
  'live.com.ar',
  'live.com.mx',
  'live.de',
  'live.es',
  'live.eu',
  'live.fr',
  'live.it',
  'live.nl',
  'msn.com',
  'outlook.at',
  'outlook.be',
  'outlook.cl',
  'outlook.co.il',
  'outlook.co.nz',
  'outlook.co.th',
  'outlook.com',
  'outlook.com.ar',
  'outlook.com.au',
  'outlook.com.my',
  'outlook.com.pe',
  'outlook.com.sg',
  'outlook.com.tr',
  'outlook.com.vn',
  'outlook.cz',
  'outlook.de',
  'outlook.dk',
  'outlook.es',
  'outlook.fr',
  'outlook.hu',
  'outlook.id',
  'outlook.ie',
  'outlook.in',
  'outlook.it',
  'outlook.jp',
  'outlook.kr',
  'outlook.lv',
  'outlook.my',
  'outlook.ph',
  'outlook.pt',
  'outlook.sa',
  'outlook.sg',
  'outlook.sk',
  'passport.com',
])

// Keep existing logins addressable after moving from the Go backend.
export function normalizeEmail(value: unknown) {
  if (typeof value !== 'string' || [...value].length > 254) return
  let [local, domain, ...extra] = value.toLowerCase().split('@')
  if (
    extra.length ||
    !domain ||
    local.length > 64 ||
    domain.length > 253 ||
    !/^([a-z\d!#$%&'*+\-/=?^_`{|}~]+)(\.[a-z\d!#$%&'*+\-/=?^_`{|}~]+)*$/i.test(
      local,
    )
  )
    return
  const parts = domain.replace(/\.$/, '').split('.')
  if (
    parts.length < 2 ||
    parts.some(
      (l) =>
        !l ||
        l.length > 63 ||
        l.startsWith('-') ||
        l.endsWith('-') ||
        !/^[a-z\u00a1-\uffff0-9-]+$/i.test(l),
    ) ||
    !/^([a-z\u00a1-\uff3f\uff41-\uffff]{2,}|xn[a-z0-9-]{2,})$/i.test(
      parts.at(-1)!,
    )
  )
    return
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.split('+')[0].replaceAll('.', '')
    domain = 'gmail.com'
  } else if (icloudDomains.has(domain) || outlookDomains.has(domain))
    local = local.split('+')[0]
  else if (yahooDomains.has(domain)) local = local.replace(/-[^-]*$/, '')
  else if (yandexDomains.has(domain)) domain = 'yandex.ru'
  return local ? local + '@' + domain : value
}
