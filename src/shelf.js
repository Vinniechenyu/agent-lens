let visible = [],
  maxShown = 60,
  lastPick = null,
  libraryScroll = 0,
  loadingMore
const byDate = (a, b) =>
  (b.date || '').localeCompare(a.date || '') ||
  a.p.localeCompare(b.p, 'en') ||
  a.path.localeCompare(b.path, 'en', { numeric: true })
function library(opt = {}, clear = false) {
  if (clear) picked.clear()
  filter = { p: '', s: '', date: '', sort: 'desc', q: '', ...opt }
  mode = 'library'
  maxShown = 60
  libraryScroll = 0
  lastPick = null
  render()
}
function filterChange() {
  if (mode === 'library') {
    maxShown = 60
    $('#gallery').scrollTop = 0
    libraryScroll = 0
    paintGallery()
    renderSide()
    renderBar()
  }
}
function filtered() {
  const f = filter,
    tokens = f.q.toLowerCase().trim().split(/\s+/).filter(Boolean),
    match = (x, t) =>
      String(x || '')
        .toLowerCase()
        .includes(t)
  const res = all().filter(
    (a) =>
      (!f.p || a.p === f.p) &&
      (!f.s || a.s === f.s) &&
      (!f.date || a.date === f.date) &&
      (!f.fav || state.stars.includes(a.id)) &&
      (!f.pending || a.s === '待归类') &&
      (!f.ids || f.ids.includes(a.id)) &&
      tokens.every((t) => match([a.p, a.s, a.t, a.date, a.path, a.k, a.memo].join(' '), t)),
  )
  return res.sort((a, b) =>
    f.sort === 'product'
      ? a.p.localeCompare(b.p, 'en') || byDate(a, b)
      : f.sort === 'asc'
        ? (a.date || '').localeCompare(b.date || '') || byDate(a, b)
        : byDate(a, b),
  )
}
function filterPicker(id, label, key, entries, model = filter) {
  const current = entries.find(([v]) => v === model[key]) || entries[0]
  const glyph = {
    pf: 'LayoutGrid',
    sf: 'PanelsTopLeft',
    df: 'CalendarDays',
    company: 'Building2',
    sort: 'ArrowDownWideNarrow',
  }[id]
  return `<div class="filter-picker">
  <button type="button" id="${id}" role="combobox" aria-label="${label}" aria-expanded="false" aria-controls="${id}-list" aria-haspopup="listbox" class="filter-trigger" data-filter="${key}">
   ${glyph ? icon(glyph, 15) : ''}<span class="truncate">${esc(current[1])}</span>${icon('ChevronDown', 13)}
  </button>
  <div id="${id}-list" class="filter-menu scroll" role="listbox" aria-label="${label}" hidden>
   ${entries
     .map(
       (
         [value, text],
         index,
       ) => `<div id="${id}-opt-${index}" role="option" aria-label="${esc(text)}" aria-selected="${value === current[0]}" data-value="${esc(value)}">
    ${id === 'pf' ? (value ? logo(value, 16) : icon('Images', 16)) : ''}<span class="grow truncate">${esc(text)}</span>${icon('Check', 16)}</div>`,
     )
     .join('')}
  </div></div>`
}
function bindPicker(trigger, model = filter, onChange = filterChange) {
  const list = trigger.nextElementSibling,
    items = Array.from(list.children),
    key = trigger.dataset.filter
  let cursor = 0,
    prefix = '',
    lastKey = 0
  function point(i, scroll = true) {
    items[cursor].classList.remove('pointed')
    cursor = clamp(i, 0, items.length - 1)
    const el = items[cursor]
    el.classList.add('pointed')
    trigger.setAttribute('aria-activedescendant', el.id)
    if (scroll) el.scrollIntoView({ block: 'nearest' })
  }
  function close() {
    list.hidden = true
    prefix = ''
    trigger.setAttribute('aria-expanded', 'false')
    trigger.removeAttribute('aria-activedescendant')
  }
  function open() {
    trigger.focus({ preventScroll: true })
    const r = trigger.getBoundingClientRect(),
      below = innerHeight - r.bottom - 14,
      above = r.top - 14
    const up = below < 240 && above > below
    list.hidden = false
    list.style.maxHeight = Math.min(326, up ? above : below) + 'px'
    list.style.minWidth = r.width + 'px'
    const left = trigger.id === 'sort' ? r.right - list.offsetWidth : r.left
    list.style.left = clamp(left, 8, innerWidth - list.offsetWidth - 8) + 'px'
    list.style.top = (up ? r.top - list.offsetHeight - 6 : r.bottom + 6) + 'px'
    trigger.setAttribute('aria-expanded', 'true')
    point(items.findIndex((el) => el.getAttribute('aria-selected') === 'true'))
  }
  function commit(el) {
    close()
    if (model[key] === el.dataset.value) return
    items.forEach((it) => it.setAttribute('aria-selected', String(it === el)))
    model[key] = el.dataset.value
    $('span', trigger).textContent = $('.truncate', el).textContent
    onChange()
  }
  trigger.onclick = () => (list.hidden ? open() : close())
  trigger.onblur = close
  list.onmousedown = (e) => e.preventDefault()
  list.onpointermove = (e) => {
    const item = e.target.closest('[role=option]')
    if (item && item !== items[cursor] && e.pointerType === 'mouse') point(items.indexOf(item), false)
  }
  list.onclick = (e) => {
    const item = e.target.closest('[role=option]')
    if (item) commit(item)
  }
  trigger.onkeydown = (e) => {
    if (e.metaKey || e.ctrlKey || e.isComposing) return
    const k = e.key
    if (k === 'Tab') {
      close()
      return
    }
    if (k === 'Escape' && list.hidden) return
    const typing = k.length === 1 && k !== ' ' && !e.altKey
    if (!typing && !['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Enter', ' '].includes(k)) return
    e.stopPropagation()
    e.preventDefault()
    if (k === 'Escape') return close()
    if (k === 'Enter' || k === ' ') return list.hidden ? open() : commit(items[cursor])
    if (list.hidden) open()
    if (typing) {
      const now = Date.now()
      prefix = (now - lastKey < 650 ? prefix : '') + k.toLowerCase()
      lastKey = now
      const i = items.findIndex((el) => $('.truncate', el).textContent.toLowerCase().startsWith(prefix))
      if (i >= 0) point(i)
    } else point(k === 'Home' ? 0 : k === 'End' ? items.length - 1 : cursor + (k === 'ArrowDown' ? 1 : -1))
  }
}
function showLibrary() {
  const f = filter,
    dates = [
      ...new Set(
        all()
          .map((a) => a.date)
          .filter(Boolean),
      ),
    ]
      .sort()
      .reverse()
  const options = (first, items) => [['', first], ...items.map((v) => [v, v])]
  $('#view').innerHTML = `<div id="filts" class="row">
 <div class="row searchbox grow">${icon('Search', 17)}<input type="search" placeholder="搜产品、功能词或笔记" aria-label="搜索截图" id="q" value="${esc(f.q)}"></div>
 ${filterPicker('pf', '产品', 'p', options('全部产品', products()))}
 ${filterPicker('sf', '场景', 's', options('全部场景', scenes()))}
 ${filterPicker('df', '采集日期', 'date', options('全部日期', dates))}${btn('clearfilter', 'RotateCcw', '清除筛选', '', '', 16)}</div>
 <div class="row gallery-top"><span class="grow quiet sm" id="results"></span>${act('group-compare', 'Columns2', '按产品对比', 'sm quick-cmp')}${act('pick-all', 'ListChecks', '全选', 'sm')}
 ${filterPicker('sort', '排序', 'sort', [
   ['desc', '最新在前'],
   ['asc', '最早在前'],
   ['product', '按产品'],
 ])}</div>
 <div id="gallery" class="scroll"></div><div id="pickbar" class="floatbar" hidden></div>`
  $$('.filter-trigger').forEach((t) => bindPicker(t))
  $('#q').oninput = (e) => {
    filter.q = e.target.value
    filterChange()
  }
  paintGallery()
  $('#gallery').scrollTop = libraryScroll
  $('#gallery').onscroll = (e) => {
    libraryScroll = e.target.scrollTop
  }
}
function paintGallery() {
  visible = filtered().map((a) => a.id)
  $('.quick-cmp').hidden = !filter.s || new Set(visible.map((id) => img(id).p)).size < 2
  $('#results').textContent = filter.forCompare
    ? '选择 2–24 张截图'
    : (filter.ids ? '本次导入 · ' : '') + visible.length + ' 张截图'
  const g = $('#gallery')
  g.innerHTML = visible.length
    ? '<div id="grid"></div><div id="endmarker"></div>'
    : !records.size
      ? `<div class="empty">${icon('Images', 38)}<h2>导入本地截图</h2><p>截图与画布保存在当前浏览器中。</p><div class="row">${act('import', 'FolderInput', '导入截图', 'primary')}${act('restore', 'ArchiveRestore', '恢复备份', 'outline')}</div></div>`
      : `<div class="empty">${icon('SearchX', 36)}<h2>${filter.fav ? '还没有符合条件的收藏' : '没有匹配的截图'}</h2>${act('library', '', '查看全部截图', 'outline')}</div>`
  loadTiles()
  pickBar()
  loadingMore?.disconnect()
  if (visible.length) {
    loadingMore = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && $('#grid') && maxShown < visible.length) {
          maxShown += 60
          loadTiles()
        }
      },
      { root: g, rootMargin: '380px' },
    )
    loadingMore.observe($('#endmarker'))
  }
}
function loadTiles() {
  const g = $('#grid')
  if (!g) return
  const tiles = visible
    .slice(g.childElementCount, maxShown)
    .map((id) => {
      const a = img(id),
        fav = state.stars.includes(id)
      return `<article class="tile ${picked.has(id) ? 'picked' : ''}" data-id="${id}" tabindex="0" role="checkbox" aria-label="${esc(a.p + ' ' + a.t)}" aria-checked="${picked.has(id)}">
  <div class="tile-img"><img src="${a.thumb}" loading="lazy" decoding="async" alt="${esc(a.t)}"><div class="tick">${icon('Check', 14)}</div><div class="t-actions">${btn('star', 'Star', fav ? '取消收藏' : '收藏', fav ? 'gold' : '', id, 17)}${btn('preview', 'Expand', '查看详情', '', id, 16)}</div></div>
  <div class="row meta">${logo(a.p, 17)}<strong class="grow truncate">${esc(a.p)}</strong><small>${esc(a.date || '日期待确认')}</small></div>
  <div class="row cap"><span class="truncate quiet">${esc(a.s)} · ${esc(a.t)}</span></div></article>`
    })
    .join('')
  g.insertAdjacentHTML('beforeend', tiles)
}
function togglePick(id, range = false) {
  if (range && lastPick && visible.includes(lastPick)) {
    const from = visible.indexOf(lastPick),
      to = visible.indexOf(id)
    visible.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((v) => picked.add(v))
  } else if (picked.has(id)) picked.delete(id)
  else picked.add(id)
  lastPick = id
  pickBar()
}
function pickBar() {
  const n = picked.size,
    p = $('#pickbar')
  if (!p) return
  for (const el of $$('.tile')) {
    const has = picked.has(el.dataset.id)
    el.classList.toggle('picked', has)
    el.setAttribute('aria-checked', has)
  }
  p.hidden = !n
  if (filter.forCompare) {
    if (n)
      p.innerHTML = `${btn('unpick', 'X', '取消选择', 'tiny', '', 16)}<strong>已选 ${n} 张</strong>${sep}${act('compare-picked', 'Columns2', '并排对比', 'primary')}`
    if (n) $('[data-act=compare-picked]', p).disabled = n < 2 || n > 24
    return
  }
  if (n)
    p.innerHTML = `${btn('unpick', 'X', '取消选择', 'tiny', '', 16)}<strong>已选 ${n} 张</strong>${sep}${act('bulk', 'Tags', '批量标注')}${act('new-picked', 'Plus', '新建画布')}${n > 1 ? act('compare-picked', 'Columns2', '并排对比') : ''}${act('add-picked', 'PanelsTopLeft', '加入当前画布', 'primary')}`
}
function star(id) {
  historyMark()
  const a = state.stars,
    k = a.indexOf(id)
  if (k < 0) a.push(id)
  else a.splice(k, 1)
  save()
  renderSide()
  if (mode === 'library') {
    const sc = $('#gallery').scrollTop
    paintGallery()
    $('#gallery').scrollTop = sc
  }
  if (modal.open) {
    const b = $('[data-act=star]', modal)
    b?.classList.toggle('gold', k < 0)
    if (b) b.title = k < 0 ? '取消收藏' : '收藏'
  }
}
function pList() {
  return `<datalist id="prods">${opts(products())}</datalist><datalist id="scenes">${opts(scenes())}</datalist>`
}
function bulk() {
  showDlg(`${mh('批量标注 ' + picked.size + ' 张')}<form id="bulk">${pList()}<label>产品<input list="prods" name="p" placeholder="保持原值"></label><label>场景<input list="scenes" name="s" placeholder="选择或输入新场景"></label><label>采集日期<input type="date" name="date"></label>
 <p class="quiet sm">留空的字段保持原值。更改只保存在图库中。</p><div class="row end">${act('close', '', '取消', 'outline')}<button class="primary">保存标注</button></div></form>`)
  $('#bulk').onsubmit = (e) => {
    e.preventDefault()
    const patch = Object.fromEntries(
      [...new FormData(e.target)].map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v),
    )
    if (Object.keys(patch).length) {
      historyMark()
      for (const id of picked) state.edits[id] = { ...state.edits[id], ...patch }
      save()
    }
    closeDlg()
    picked.clear()
    render()
  }
}
function showMatrix() {
  if (!records.size) {
    $('#view').innerHTML =
      `<div class="empty">${icon('Grid2X2', 38)}<h2>导入截图后可按场景对比产品</h2>${act('import', 'FolderInput', '导入截图', 'primary')}</div>`
    return
  }
  const items = all(),
    ps = products(),
    ss = scenes().filter((s) => items.some((a) => a.s === s)),
    freq = new Map()
  for (const a of items) {
    const k = a.p + '\\n' + a.s
    freq.set(k, (freq.get(k) || 0) + 1)
  }
  const cell = (p, s) => {
    let n = freq.get(p + '\\n' + s) || 0
    const heat = Math.round(10 + Math.min(1, Math.sqrt(Math.max(0, n - 1) / 44)) * 58)
    return `<td>${n ? `<button data-act="matrix-cell" data-id="${esc(p)}" data-s="${esc(s)}" title="${esc(p + ' · ' + s)}" style="--heat:${heat}%">${n}</button>` : '<span class="muted">–</span>'}</td>`
  }
  $('#view').innerHTML =
    `<div class="matrix-wrap scroll"><table class="matrix"><thead><tr><th>截图数</th>${ss.map((s) => `<th>${act('scene', '', s, '', s)}</th>`).join('')}</tr></thead><tbody>${ps.map((p) => `<tr><th><button data-act="product" data-id="${esc(p)}">${logo(p, 17)}${esc(p)}</button></th>${ss.map((s) => cell(p, s)).join('')}</tr>`).join('')}</tbody></table><p class="quiet sm">按已标注的场景统计，空白仅代表图库中没有对应截图。点击列名可跨产品选图。</p></div>`
}
function quickCompare() {
  const pool = new Map()
  for (const id of visible) {
    const product = img(id).p
    if (!pool.has(product)) pool.set(product, [])
    pool.get(product).push(id)
  }
  const groups = Array.from(pool.values())
  if (groups.length < 2) return
  startCompare(true, groups)
}
function switchExample(i, dir) {
  const c = compareState,
    k = c.items[i],
    ids = c.groups[i]
  k.id = ids[(ids.indexOf(k.id) + dir + ids.length) % ids.length]
  const x = $('.compare-grid').scrollLeft
  showCompare()
  $('.compare-grid').scrollLeft = x
}
function startCompare(fromShelf = false, groups = null) {
  let items = fromShelf
    ? (groups ? groups.map((g) => g[0]) : [...picked]).map((id, i) => node(id, 0, 0, i % 5))
    : selected().filter((n) => n.id)
  if (!fromShelf && items.length < 2) items = board().nodes.filter((n) => n.id)
  items = items.filter((n) => img(n.id))
  if (items.length < 2) return toast('先选择至少两张截图')
  if (items.length > 24 && !groups) return toast('一次最多并排查看 24 张，更多截图可以新建画布排列')
  returnMode = fromShelf ? 'library' : 'board'
  compareState = { items, groups, lock: true, trans: items.map(() => ({ z: 1, x: 0, y: 0 })), last: 0 }
  mode = 'compare'
  render()
}
function showCompare() {
  const c = compareState,
    items = c.items,
    linked = returnMode === 'board',
    b = board()
  $('#view').innerHTML = `<div id="comparison" class="scroll">
 <div class="row cmp-bar"><h2 class="grow truncate">${esc(linked ? b.q || b.name : c.groups ? filter.s + ' · 产品对比' : '所选截图')}</h2>${btn('cminus', 'Minus', '缩小')}<span id="clevel">100%</span>${btn('cplus', 'Plus', '放大')}${btn('creset', 'Maximize', '重置对比视图')}${act('lock', 'Link2', '同步缩放', c.lock ? 'on' : 'outline')}</div>
 <div class="compare-grid scroll" data-total="${items.length}" style="--n:${items.length}">${items
   .map((n, i) => {
     const a = img(n.id),
       group = c.groups?.[i]
     return `<div class="column" style="${styleOf(n.c)}"><div class="row">${logo(a.p, 22)}<strong class="truncate grow">${esc(a.p)}</strong><span class="date">${esc(a.date || '')}</span>${btn('preview', 'Expand', '查看原图与来源', '', a.id, 16)}</div>
  <div class="cmp-view" data-idx="${i}"><img src="${src(a, true)}" loading="lazy" data-high="1" data-compare="${a.id}" alt="${esc(a.t)}" data-fallback="${a.id}"></div>
  <div class="row c-meta"><span class="truncate grow">${esc(a.t)}</span>${group?.length > 1 ? `<div class="row cycle">${btn('cycle-prev', 'ChevronLeft', '上一张', 'tiny', i, 15)}<small>${group.indexOf(n.id) + 1} / ${group.length}</small>${btn('cycle-next', 'ChevronRight', '下一张', 'tiny', i, 15)}</div>` : ''}${linked ? btn('edit-node', 'Pencil', '编辑观察', 'tiny', n.key, 15) : ''}</div>
  ${linked ? `<div class="inspect-text"><h3>${esc(n.title)}</h3><p>${esc(n.body || a.memo || '')}</p></div>` : `<small>${esc(a.memo || a.s)}</small>`}</div>`
   })
   .join(
     '',
   )}</div>${linked ? `<div class="conclusion"><h3>对比结论</h3><textarea id="conclusion" rows="3" placeholder="记录看到了什么差异，还要验证什么">${esc(b.result)}</textarea></div>` : ''}</div>`
  for (const el of $$('.cmp-view')) {
    const i = +el.dataset.idx
    el.onpointerenter = () => {
      c.last = i
      compareTransform()
    }
    el.onwheel = (e) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      cmpZoom(
        Math.exp(-clamp(e.deltaY * 0.003, -0.3, 0.3)),
        i,
        (e.clientX - r.x) / r.width - 0.5,
        (e.clientY - r.y) / r.height - 0.5,
      )
    }
    el.ondblclick = () => {
      c.trans[i].z > 1 ? cmpZoom(0, i) : cmpZoom(2.25, i)
    }
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId)
      let prev = { x: e.clientX, y: e.clientY }
      el.onpointermove = (m) => {
        let t = c.trans[i]
        t.x += (m.clientX - prev.x) / el.clientWidth
        t.y += (m.clientY - prev.y) / el.clientHeight
        prev = { x: m.clientX, y: m.clientY }
        linkPan(i)
      }
      el.onlostpointercapture = () => (el.onpointermove = null)
    }
  }
  compareTransform()
  const con = $('#conclusion')
  if (con) {
    con.onfocus = () => {
      con.dataset.changed = ''
    }
    con.oninput = () => {
      if (!con.dataset.changed) {
        historyMark()
        con.dataset.changed = 'yes'
      }
      b.result = con.value
      save()
    }
  }
}
function cmpZoom(d, i = compareState.last, px = 0, py = 0) {
  const t = compareState.trans[i],
    z = clamp(t.z * d, 1, 10)
  t.x = px - ((px - t.x) * z) / t.z
  t.y = py - ((py - t.y) * z) / t.z
  t.z = z
  linkPan(i)
}
function linkPan(i) {
  const c = compareState,
    t = c.trans[i],
    l = (t.z - 1) / 2
  t.x = clamp(t.x, -l, l)
  t.y = clamp(t.y, -l, l)
  if (c.lock) c.trans = c.trans.map(() => ({ ...t }))
  c.last = i
  compareTransform()
}
function compareTransform() {
  const c = compareState
  $$('.cmp-view img').forEach((im, i) => {
    const v = c.trans[i]
    if (v.z > 1.05 && !im.dataset.high) {
      im.dataset.high = '1'
      im.src = src(img(im.dataset.compare), true)
    }
    im.style.transform = `translate(${100 * v.x}%, ${100 * v.y}%) scale(${v.z})`
  })
  $('#clevel').textContent = Math.round(c.trans[c.last].z * 100) + '%'
}
