// Group order and pins belong to the local workspace, never to product releases.
const plainNames = (names) =>
  Array.isArray(names) ? [...new Set(names.filter((n) => typeof n === 'string' && n.trim()))] : []
function cleanLayout(raw) {
  if (!Array.isArray(raw?.groups)) return null
  const keys = new Set(),
    groups = []
  for (const g of raw.groups) {
    if (
      !g ||
      typeof g.id !== 'string' ||
      !/^[a-zA-Z0-9-]{1,64}$/.test(g.id) ||
      keys.has(g.id) ||
      typeof g.name !== 'string'
    )
      continue
    keys.add(g.id)
    groups.push({
      id: g.id,
      name: g.id === 'other' ? '未分组' : g.name.slice(0, 32),
      items: plainNames(g.items),
    })
  }
  return { groups, pins: plainNames(raw.pins) }
}
function arranged(fromUpdates = false) {
  const names = catalogNames(),
    available = new Set(names)
  const prefs = cleanLayout(state.productLayout) || { groups: [], pins: [] }
  const groups = prefs.groups.filter((g) => g.id !== 'other')
  const other = prefs.groups.find((g) => g.id === 'other') || { id: 'other', name: '未分组', items: [] }
  groups.push(other)
  for (const g of groups) g.items = g.items.filter((n) => available.delete(n))
  if (fromUpdates && !state.productLayout) {
    for (const p of recentProducts()) if (available.delete(p.name)) other.items.push(p.name)
  }
  other.items.push(...available)
  return { groups, pins: prefs.pins.filter((n) => names.includes(n)) }
}
function inGroup(g, layout) {
  return [
    ...layout.pins.filter((n) => g.items.includes(n)),
    ...g.items.filter((n) => !layout.pins.includes(n)),
  ]
}
function orderRow(name, button, pinned) {
  const title = pinned ? '取消置顶' : '组内置顶'
  return `<div class="product-line ${pinned ? 'is-pinned' : ''}" data-sort-product="${esc(name)}">
   <span class="grip" title="拖动排序" aria-hidden="true">${icon('GripVertical', 15)}</span>${button}
   <div class="line-actions">${btn('pin-product', pinned ? 'PinOff' : 'Pin', title, 'tiny', name, 14)}${btn('order-options', 'Ellipsis', '管理 ' + name, 'tiny', name, 16)}</div>
   ${pinned ? '<span class="pinned-mark" title="已置顶">' + icon('Pin', 13) + '</span>' : ''}
  </div>`
}
function groupRows(layout, row, updates = false) {
  const grouped = layout.groups.length > 1 || layout.groups[0]?.id !== 'other'
  return layout.groups
    .map((g) => {
      const names = inGroup(g, layout).filter((n) => !updates || productProfile(n))
      const content =
        names.map((n) => orderRow(n, row(n), layout.pins.includes(n))).join('') +
        (!names.length && grouped
          ? `<div class="empty-group" data-drop-group="${esc(g.id)}">拖动产品到这里</div>`
          : '')
      if (!grouped) return content
      const extra =
        g.id === 'other' ? '' : btn('edit-group', 'Ellipsis', '管理分组 ' + g.name, 'tiny', g.id, 16)
      return sectionBlock(
        (updates ? 'updates-' : 'group-') + g.id,
        g.name,
        extra,
        content,
        names.length,
        g.id,
      )
    })
    .join('')
}
const orderSource = (el) => !!el?.closest('.updates-view')
const fromOrderControl = (el) =>
  el?.closest('#pop') ? $('#pop').dataset.orderFrom === 'updates' : orderSource(el)
function saveOrder(layout, focusName = '', updates = false) {
  const scroll = $('.updates-view')?.scrollTop || 0
  historyMark()
  state.productLayout = layout
  save()
  hideMenu()
  renderSide()
  if (mode === 'updates') {
    showUpdates()
    $('.updates-view').scrollTop = scroll
  }
  if (mode === 'matrix') {
    const y = $('.matrix-wrap')?.scrollTop || 0,
      x = $('.matrix-wrap')?.scrollLeft || 0
    showMatrix()
    $('.matrix-wrap')?.scrollTo(x, y)
  }
  if (mode === 'library' && $('#pf')) {
    const curr = $('#pf').parentElement
    curr.outerHTML = filterPicker('pf', '产品', 'p', [['', '全部产品'], ...products().map((n) => [n, n])])
    bindPicker($('#pf'))
  }
  if (focusName) {
    const group = layout.groups.find((g) => g.items.includes(focusName))
    if (group) setFolded((updates ? 'updates-' : 'group-') + group.id, false)
    const row = $$((updates ? '.updates-view' : '.nav-scroll') + ' .product-line').find(
      (el) => el.dataset.sortProduct === focusName,
    )
    if (row) {
      row.scrollIntoView({ block: 'nearest' })
      $('.nav,.update-row', row)?.focus({ preventScroll: true })
    }
  }
}
function pinProduct(name, updates) {
  const layout = arranged(updates),
    i = layout.pins.indexOf(name)
  if (i < 0) layout.pins.unshift(name)
  else layout.pins.splice(i, 1)
  saveOrder(layout, name, updates)
}
function moveInLayout(layout, name, toId, anchor = '', after = false) {
  const origin = layout.groups.find((g) => g.items.includes(name)),
    to = layout.groups.find((g) => g.id === toId)
  if (!origin || !to || anchor === name) return false
  const pin = layout.pins.includes(name)
  origin.items.splice(origin.items.indexOf(name), 1)
  if (pin) {
    layout.pins.splice(layout.pins.indexOf(name), 1)
    to.items.push(name)
  }
  const list = pin ? layout.pins : to.items
  const peers = inGroup(to, layout).filter((n) => n !== name && layout.pins.includes(n) === pin)
  const target = peers.indexOf(anchor)
  const pos = target !== -1 ? target + Number(after) : anchor && !pin ? 0 : peers.length
  const before = peers[pos]
  list.splice(before ? list.indexOf(before) : list.length, 0, name)
  return true
}
function moveRelative(name, delta, updates) {
  const layout = arranged(updates),
    g = layout.groups.find((g) => g.items.includes(name))
  if (!g) return
  const peers = inGroup(g, layout).filter(
    (n) => layout.pins.includes(n) === layout.pins.includes(name) && (!updates || productProfile(n)),
  )
  const other = peers[peers.indexOf(name) + delta]
  if (other && moveInLayout(layout, name, g.id, other, delta > 0)) saveOrder(layout, name, updates)
}
function orderOptions(name, el) {
  const updates = orderSource(el),
    layout = arranged(updates),
    group = layout.groups.find((g) => g.items.includes(name))
  if (!group) return
  const peers = inGroup(group, layout).filter(
    (n) => layout.pins.includes(n) === layout.pins.includes(name) && (!updates || productProfile(n)),
  )
  const index = peers.indexOf(name),
    pinned = layout.pins.includes(name)
  popup(
    el,
    act('pin-product', pinned ? 'PinOff' : 'Pin', pinned ? '取消置顶' : '组内置顶', '', name) +
      (index > 0 ? act('up-product', 'ArrowUp', '上移', '', name) : '') +
      (index < peers.length - 1 ? act('down-product', 'ArrowDown', '下移', '', name) : '') +
      line +
      (layout.groups.length > 1 ? act('pick-group', 'FolderInput', '移至分组', '', name) : '') +
      act('add-group', 'FolderPlus', '新建分组', '', name),
  )
  $('#pop').dataset.orderFrom = updates ? 'updates' : 'side'
}
function pickGroup(name, updates) {
  const layout = arranged(updates)
  showDlg(
    mh('移动 ' + name) +
      '<div class="group-picker">' +
      layout.groups
        .filter((g) => !g.items.includes(name))
        .map((g) => act('choose-group', 'Folder', g.name, '', g.id))
        .join('') +
      '</div>',
    'group-dialog',
  )
  for (const b of $$('[data-act=choose-group]', modal))
    b.onclick = () => {
      if (moveInLayout(layout, name, b.dataset.id)) {
        closeDlg()
        saveOrder(layout, name, updates)
      }
    }
}
function groupForm(id = '', product = '', updates = false) {
  const layout = arranged(updates),
    existing = layout.groups.find((g) => g.id === id)
  if ((id && !existing) || id === 'other') return
  showDlg(
    `${mh(existing ? '编辑产品分组' : '新建产品分组')}<form id="group-form">
 <label>分组名称<input data-focus name="group" required maxlength="32" value="${esc(existing?.name || '')}"></label>
 <div class="row end">${existing ? act('ungroup', 'FolderMinus', '解散分组', 'quiet') + '<span class="grow"></span>' : ''}${act('close', '', '取消', 'outline')}<button class="primary">${existing ? '保存' : '创建'}</button></div></form>`,
    'group-dialog',
  )
  const input = $('#group-form input')
  input.oninput = () => input.setCustomValidity('')
  $('#group-form').onsubmit = (e) => {
    e.preventDefault()
    const name = input.value.trim()
    if (!name || layout.groups.some((g) => g.id !== id && g.name === name)) {
      input.setCustomValidity(name ? '已有同名分组' : '请输入分组名称')
      input.reportValidity()
      return
    }
    if (existing) existing.name = name
    else {
      const g = { id: uid(), name, items: [] }
      layout.groups.splice(layout.groups.length - 1, 0, g)
      if (product) moveInLayout(layout, product, g.id)
      id = g.id
    }
    if (!existing) setFolded('products', false)
    closeDlg()
    saveOrder(layout, product, updates)
    if (!product)
      $$('.group-heading')
        .find((el) => el.dataset.dropGroup === id && el.offsetWidth)
        ?.scrollIntoView({ block: 'nearest' })
  }
  if (existing)
    $('[data-act=ungroup]', modal).onclick = () => {
      showDlg(
        mh('解散「' + existing.name + '」？') +
          `<p>组内产品会移到「未分组」，截图和画布会保留。</p><div class="row end">${act('close', '', '取消', 'outline')}${act('confirm-ungroup', '', '解散分组', 'primary')}</div>`,
      )
      $('[data-act=confirm-ungroup]', modal).onclick = () => {
        layout.groups = layout.groups.filter((g) => g.id !== id)
        setFolded('group-' + id, false)
        setFolded('updates-' + id, false)
        layout.groups.at(-1).items.push(...existing.items)
        closeDlg()
        saveOrder(layout)
      }
    }
}

let sorting = null,
  blockProductClick = false
function highlightSort(d) {
  if (!d.active) return
  d.ghost.style.left = clamp(d.x + 12, 3, innerWidth - d.ghost.offsetWidth - 4) + 'px'
  d.ghost.style.top = clamp(d.y + 12, 3, innerHeight - d.ghost.offsetHeight - 4) + 'px'
  const hit = document.elementFromPoint(d.x, d.y)
  const row = hit?.closest('[data-sort-product],[data-drop-group]')
  if (d.mark) d.mark.classList.remove('drop-top', 'drop-bottom', 'drop-inside')
  d.mark = null
  d.target = null
  if (!row || row === d.row) return
  if (row.dataset.dropGroup) {
    d.target = { group: row.dataset.dropGroup, anchor: '', after: true }
    d.mark = row
    row.classList.add('drop-inside')
    return
  }
  const anchor = row.dataset.sortProduct,
    g = d.layout.groups.find((g) => g.items.includes(anchor))
  if (!g) return
  const box = row.getBoundingClientRect()
  const pinned = d.layout.pins.includes(d.name),
    different = d.layout.pins.includes(anchor) !== pinned
  const container = row.closest('.update-grid')
  const grid = container && getComputedStyle(container).gridTemplateColumns.split(' ').length > 1
  const after = different ? !pinned : grid ? d.x > box.left + box.width / 2 : d.y > box.top + box.height / 2
  d.target = { group: g.id, anchor, after }
  d.mark = row
  if (different) {
    const peers = $$('.product-line', row.parentElement).filter(
      (el) =>
        g.items.includes(el.dataset.sortProduct) && d.layout.pins.includes(el.dataset.sortProduct) !== pinned,
    )
    d.mark = (pinned ? peers[0] : peers.at(-1)) || row
  }
  d.mark.classList.add(after ? 'drop-bottom' : 'drop-top')
}
function sortFrame() {
  const d = sorting
  if (!d?.active) return
  const box = document.elementFromPoint(d.x, d.y)?.closest('.nav-scroll,.updates-view')
  if (box) {
    const r = box.getBoundingClientRect(),
      dy = d.y - r.top,
      end = r.bottom - d.y
    const v = dy < 32 ? -Math.min(13, Math.ceil((32 - dy) / 3)) : end < 32 ? Math.ceil((32 - end) / 3) : 0
    if (v) {
      box.scrollTop += v
      highlightSort(d)
    }
  }
  d.frame = requestAnimationFrame(sortFrame)
}
function endSort(e, drop = false) {
  const d = sorting
  if (!d || (e?.pointerId != null && d.id !== e.pointerId)) return
  sorting = null
  if (!d.active) return
  if (drop && e) {
    d.x = e.clientX
    d.y = e.clientY
    highlightSort(d)
  }
  cancelAnimationFrame(d.frame)
  d.ghost.remove()
  d.row.classList.remove('sorting')
  d.mark?.classList.remove('drop-top', 'drop-bottom', 'drop-inside')
  document.body.classList.remove('product-dragging')
  blockProductClick = true
  setTimeout(() => (blockProductClick = false), 0)
  if (drop && d.target && moveInLayout(d.layout, d.name, d.target.group, d.target.anchor, d.target.after))
    saveOrder(d.layout, d.name, d.updates)
}
document.addEventListener('pointerdown', (e) => {
  const row = e.target.closest('[data-sort-product]')
  if (
    !row ||
    e.button !== 0 ||
    !e.isPrimary ||
    modal.open ||
    e.target.closest('.line-actions') ||
    (e.pointerType === 'touch' && !e.target.closest('.grip'))
  )
    return
  const updates = orderSource(row)
  sorting = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    row,
    name: row.dataset.sortProduct,
    updates,
    layout: arranged(updates),
  }
})
document.addEventListener('pointermove', (e) => {
  const d = sorting
  if (!d || d.id !== e.pointerId) return
  if (!d.active) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
    d.active = true
    d.row.classList.add('sorting')
    document.body.classList.add('product-dragging')
    d.row.setPointerCapture?.(d.id)
    d.ghost = document.createElement('div')
    d.ghost.className = 'sort-ghost row'
    d.ghost.innerHTML = logo(d.name, 17) + '<span class="truncate">' + esc(d.name) + '</span>'
    document.body.appendChild(d.ghost)
    d.frame = requestAnimationFrame(sortFrame)
  }
  d.x = e.clientX
  d.y = e.clientY
  highlightSort(d)
})
document.addEventListener('pointerup', (e) => endSort(e, true))
document.addEventListener('pointercancel', (e) => endSort(e))
window.addEventListener('blur', () => endSort())
document.addEventListener(
  'click',
  (e) => {
    if (blockProductClick) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },
  true,
)
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Escape' && sorting) {
      endSort()
      e.stopImmediatePropagation()
      e.preventDefault()
      return
    }
    const row = e.target.closest('[data-sort-product]')
    if (row && e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      e.stopImmediatePropagation()
      moveRelative(row.dataset.sortProduct, e.key === 'ArrowUp' ? -1 : 1, orderSource(row))
    }
  },
  true,
)
document.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('[data-sort-product]')
  if (!row) return
  e.preventDefault()
  orderOptions(row.dataset.sortProduct, $('[data-act=order-options]', row))
})
