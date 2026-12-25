// Curated product history only. Captures and their dates are independent of releases.
function productProfile(name) {
  const canonical = PRODUCT_NAMES[productIcons.get(name.trim().toLowerCase())]
  return canonical ? PROFILES[canonical] : null
}
function productHeading(profile, title) {
  const scope = filter.fav || filter.pending ? '<span class="profile-scope">' + esc(title) + '</span>' : ''
  return `<div class="profile-heading grow">
  <div class="profile-identity row">${logo(filter.p, 26)}<h2>${esc(filter.p)}</h2>
   <span class="profile-company" title="${esc(profile.owner || profile.company)}">${esc(profile.company)}</span>${scope}
  </div>
  <div class="profile-insight">
   <span class="profile-trend">${icon('TrendingUp', 16)}<span>${esc(profile.trend)}</span></span>
   <button class="history-trigger" data-act="product-history" aria-haspopup="dialog">演进历程${icon('ChevronRight', 14)}</button>
  </div>
 </div>`
}
function productHistory(name) {
  const profile = productProfile(name)
  if (!profile) return
  const { company, owner, ownerUrl, history } = profile
  const byline = ownerUrl
    ? `<a href="${esc(ownerUrl)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(owner || company)}${icon('ArrowUpRight', 13)}</a>`
    : esc(owner || company)
  const entries = history
    .map(
      ([date, title, note, url]) => `<li>
   <span class="history-date">${esc(date)}</span>
   <div class="history-entry"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" aria-label="${esc(title)}，打开官方来源（新标签页）">${esc(title)}${icon('ArrowUpRight', 14)}</a>
   <p>${esc(note)}</p></div>
  </li>`,
    )
    .join('')
  showDlg(
    `<div class="row modal-head">
  ${logo(name, 33)}<div class="grow"><h2 id="history-title">${esc(name)} · 演进历程</h2>
  <div class="history-company">${byline}</div></div>${xBtn()}
 </div>
 <ol class="history-list">${entries}</ol>
 <div class="history-foot">点击标题查看官方来源<span>资料更新于 ${esc(profile.updatedAt.replaceAll('-', '.'))}</span></div>`,
    'profile-dialog scroll',
    'history-title',
  )
  modal.scrollTop = 0
}

function recentProducts() {
  return PRODUCT_NAMES.map((name) => {
    const p = PROFILES[name]
    const record = p.history.find((h) => /^20\d\d\.\d\d/.test(h[0]))
    return { name, ...p, when: record?.[0] || '', headline: record?.[1] || p.history[0][1] }
  }).sort(
    (a, b) =>
      b.updatedAt.localeCompare(a.updatedAt) ||
      b.when.localeCompare(a.when) ||
      a.name.localeCompare(b.name, 'en'),
  )
}
let updatesStyle = 'grid',
  updatesFilter = { onlyPins: false, company: '' }
try {
  if (localStorage.getItem(STORE + '.updates') === 'list') updatesStyle = 'list'
} catch {}
function updateItem({ name, company, trend, when, headline }, style) {
  const label = `<span class="update-name"><strong>${esc(name)}</strong><small>${esc(company)}</small></span>`
  const date = `<span class="update-date">${esc(when)}</span>`
  const summary = `<span class="summary">${esc(trend)}</span>`
  const preview =
    style === 'grid'
      ? `<span class="update-stage">
    ${date}${logo(name, 41)}<strong class="milestone">${esc(headline)}</strong>${summary}
    </span><span class="update-caption">${label}<span class="open-history">${icon('History', 15)}</span></span>`
      : `<span class="row">${logo(name, 26)}${label}</span>${summary}<span class="update-end">${date}${icon('ChevronRight', 14)}</span>`
  return `<button class="update-row" data-act="product-history" data-id="${esc(name)}" aria-label="${esc(name)} 演进历程" aria-haspopup="dialog">${preview}</button>`
}
function showUpdates() {
  const layout = arranged(true),
    items = new Map(recentProducts().map((v) => [v.name, v]))
  const options = [
    ['', '全部公司'],
    ...[...new Set(Array.from(items.values(), (p) => p.company))]
      .sort((a, b) => a.localeCompare(b, 'zh'))
      .map((n) => [n, n]),
  ]
  const catalog = {
    ...layout,
    groups: layout.groups.map((g) => ({
      ...g,
      items: g.items.filter((name) => {
        const v = items.get(name)
        return (
          v &&
          (!updatesFilter.onlyPins || layout.pins.includes(name)) &&
          (!updatesFilter.company || v.company === updatesFilter.company)
        )
      }),
    })),
  }
  if (updatesFilter.company || updatesFilter.onlyPins)
    catalog.groups = catalog.groups.filter((g) => g.items.length)
  const hasItems = catalog.groups.some((g) => g.items.length)
  const scope = (id, ico, txt, count) =>
    `<button data-act="update-scope" data-id="${id}" aria-pressed="${updatesFilter.onlyPins === (id === 'pinned')}">${icon(ico, 15)}${txt}<small>${count}</small></button>`
  const display = (id, ico, txt) =>
    `<button data-act="update-style" data-id="${id}" title="${txt}" aria-label="${txt}" aria-pressed="${updatesStyle === id}">${icon(ico, 16)}</button>`
  const content = groupRows(catalog, (name) => updateItem(items.get(name), updatesStyle), true)
  $('#view').innerHTML = `<div class="update-filters row">
   ${scope('all', 'LayoutGrid', '全部', items.size)}
   ${scope('pinned', 'Pin', '置顶', layout.pins.filter((n) => items.has(n)).length)}
   ${filterPicker('company', '所属公司', 'company', options, updatesFilter)}
   <span class="grow"></span><div class="row lens-view">${display('grid', 'Grid2X2', '卡片视图')}${display('list', 'List', '列表视图')}</div>
  </div>
  <div class="updates-view scroll"><div class="update-${updatesStyle}">${hasItems ? content : `<div class="empty">${icon('Pin', 30)}<h2>${updatesFilter.onlyPins ? '还没有符合条件的置顶产品' : '没有匹配的产品'}</h2>${act('clear-updates', '', '查看全部产品', 'outline')}</div>`}</div></div>`
  bindPicker($('#company'), updatesFilter, showUpdates)
}
