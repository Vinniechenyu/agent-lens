const W = 400,
  GAP = 44
let panning = false,
  resizeID
function placement(r, width, height, pad = 0) {
  // Position a full screenshot behind a rectangular magnifier.
  const [x, y, w, h] = r,
    aspect = width / height
  let fw = Math.min(1, Math.max(w, h * aspect) * (1 + pad)),
    fh = fw / aspect
  if (fh > 1) {
    fh = 1
    fw = aspect
  }
  return [clamp(x + w / 2 - fw / 2, 0, 1 - fw), clamp(y + h / 2 - fh / 2, 0, 1 - fh), fw, fh]
}
function excerpt(a, f) {
  const r = placement(f, 374 / a.w, 142 / a.h, 0.09)
  return `<div class="excerpt"><img class="cropimg" src="${src(a, true)}" data-fallback="${a.id}" style="width:${100 / r[2]}%;height:${100 / r[3]}%;left:${(-100 * r[0]) / r[2]}%;top:${(-100 * r[1]) / r[3]}%"></div>`
}
function renderNode(n) {
  const a = img(n.id),
    has = !!(n.title || n.body || n.focus)
  let body = '',
    f = n.focus
  if (a) {
    const trim = a.trim ? 0.035 : 0,
      ht = W * (a.h / a.w) * (1 - trim)
    const scale = Math.min(1, 300 / ht),
      sw = W * scale,
      sh = ht * scale,
      offset = (W - sw) / 2
    const [fx, fy, fw, fh] = f || [0.5, 1, 0, 0],
      left = offset + sw * fx,
      top = (sh * (fy - trim)) / (1 - trim),
      width = fw * sw,
      height = (fh * sh) / (1 - trim)
    const spot = clamp(top + height, 0, sh),
      x = left + width / 2,
      y = sh + 44,
      mid = spot + (y - spot) / 2
    body = `<div class="row nhead">${logo(a.p, 26)}<strong class="grow truncate">${esc(a.p)}</strong><span class="date">${esc((a.date || '日期待确认').replaceAll('-', '.'))}</span></div>
  <div class="shot" style="height:${sh}px"><img src="${a.thumb}" alt="${esc(a.t)}" data-image="${a.id}" data-fallback="${a.id}" style="width:${sw}px;left:${offset}px;top:${(-trim * sh) / (1 - trim)}px">
  ${f ? `<div class="frame" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"></div>` : ''}</div>`
    if (has)
      body += `<svg class="joint" width="400" height="${y + 4}" style="top:42px"><path d="M ${x} ${spot} C ${x} ${mid + 4} 200 ${mid - 4} 200 ${y}" stroke="var(--tone)" stroke-opacity=".75" stroke-width="1.8" stroke-dasharray="4 4" fill="none"/><circle cx="${x}" cy="${spot}" r="4.5" fill="var(--tone)" stroke="white" stroke-width="1.5"/><circle cx="200" cy="${y}" r="4.5" fill="var(--tone)" stroke="white" stroke-width="1.5"/></svg>`
  } else if (n.id) {
    body = '<div class="note"><p>来源缺失，请重新导入原图</p></div>'
  }
  if (has || !n.id)
    body += `<div class="note" style="margin-top:${a ? 44 : 0}px">${a && f ? excerpt(a, f) : ''}${n.title ? `<h3>${esc(n.title)}</h3>` : ''}<p>${esc(n.body)}</p>${btn('edit-node', 'Pencil', '编辑笔记', 'tiny edit', n.key, 14)}</div>`
  return `<article data-key="${esc(n.key)}" class="node ${a ? '' : 'standalone'}" style="width:${W}px;left:${n.x}px;top:${n.y}px;${styleOf(n.c)}">${body}</article>`
}
const worldEl = (k) => $$('.node').find((el) => el.dataset.key === k)
function showBoard() {
  const b = board()
  $('#view').innerHTML =
    `<section id="stage" aria-label="无限画布"><div id="world">${b.q ? `<div class="question" data-act="edit-board" title="编辑问题和结论">${esc(b.q)}</div>` : ''}${b.nodes.map(renderNode).join('')}</div>
 ${b.nodes.length ? '' : `<div class="empty">${icon('Images', 40)}<h2>添加要对比的截图</h2>${act('add', 'Plus', '从图库选择', 'primary')}<p>也可以拖入本地图片</p></div>`}
 <div id="boxpick" hidden></div><div id="nodeTools" class="node-menu" hidden></div>
 <div class="floatbar" id="tools">${btn('select', 'MousePointer2', '选择与框选  V', '', '', 21)}${btn('hand', 'Hand', '平移  H 或按住空格', '', '', 20)}${sep}${btn('note', 'StickyNote', '添加便签  N', '', '', 20)}${btn('focus', 'Scan', '框选放大细节  F', '', '', 20)}${btn('tidy', 'AlignStartVertical', '自动排列截图', '', '', 20)}${sep}${btn('undo', 'Undo2', '撤销  ⌘ Z', '', '', 19)}${btn('redo', 'Redo2', '重做  ⇧ ⌘ Z', '', '', 19)}</div>
 <div class="floatbar" id="zoom">${btn('minus', 'Minus', '缩小', '', '', 17)}<button class="pct" data-act="actual" title="恢复 100%">100%</button>${btn('plus', 'Plus', '放大', '', '', 17)}${sep}${btn('fit', 'Maximize', '适应画布  0', '', '', 17)}</div></section>`
  $('#stage').addEventListener('wheel', boardWheel, { passive: false })
  $('#stage').onpointerdown = boardDown
  $('#stage').ondblclick = (e) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    if (modal.open || !hit || hit.closest('button,[data-act]')) return
    const k = hit.closest('.node')?.dataset.key
    if (k) editNode(k)
    else if (tool === 'select') noteEditor(null, toWorld(e))
  }
  $('#stage').oncontextmenu = (e) => {
    e.preventDefault()
    const n = e.target.closest('.node')
    if (n) editNode(n.dataset.key)
  }
  if (!b.pan || b.pan.width !== $('#stage').clientWidth || b.pan.height !== $('#stage').clientHeight)
    fitBoard()
  else applyPan()
  chooseTool(tool)
  syncSelection()
}
function chooseTool(v) {
  tool = v
  if (!$('#stage')) return
  $('#stage').classList.toggle('hand', space || v === 'hand')
  $('#stage').classList.toggle('marking', v === 'focus')
  for (const b of $$('#tools button')) b.classList.toggle('active', b.dataset.act === (space ? 'hand' : v))
}
function rectFor(n) {
  let el = worldEl(n.key)
  return { x: n.x, y: n.y, w: W, h: el?.offsetHeight || 320 }
}
function fitBoard(list = board().nodes) {
  const b = board(),
    st = $('#stage')
  if (!st) return
  const width = st.clientWidth,
    height = st.clientHeight,
    r = list.map(rectFor)
  if (list === b.nodes && b.q) r.push({ x: 0, y: 0, w: $('.question').offsetWidth, h: 42 })
  if (!r.length) r.push({ x: 0, y: 0, w: 500, h: 300 })
  const l = Math.min(...r.map((v) => v.x)),
    t = Math.min(...r.map((v) => v.y)),
    dx = Math.max(...r.map((v) => v.x + v.w)) - l,
    dy = Math.max(...r.map((v) => v.y + v.h)) - t
  const z = clamp(Math.min((width - (width > 850 ? 94 : 48)) / dx, (height - 126) / dy), 0.035, 1.25)
  b.pan = { x: (width - dx * z) / 2 - l * z, y: (height - 66 - dy * z) / 2 - t * z, z, width, height }
  applyPan()
  save()
}
let loadTimer
function applyPan() {
  const { x, y, z } = board().pan,
    w = $('#world')
  if (!w) return
  w.style.transform = `translate3d(${x}px,${y}px,0) scale(${z})`
  const st = $('#stage')
  let sp = 22 * z
  while (sp < 13) sp *= 2
  while (sp > 34) sp /= 2
  st.style.backgroundSize = sp + 'px ' + sp + 'px'
  st.style.backgroundPosition = x + 'px ' + y + 'px'
  $('#zoom .pct').textContent = Math.round(z * 100) + '%'
  menuPosition()
  clearTimeout(loadTimer)
  loadTimer = setTimeout(() => {
    if (!$('#stage')) return
    for (const im of $$('#world [data-image]')) {
      const r = im.getBoundingClientRect(),
        a = img(im.dataset.image)
      const isClose =
        (z > 1.13 || r.width * devicePixelRatio > 840) &&
        r.bottom >= 0 &&
        r.top < innerHeight &&
        r.right >= 0 &&
        r.left < innerWidth
      if (isClose && !im.dataset.high) {
        im.dataset.high = 1
        im.src = src(a, true)
      }
      if (!isClose && im.dataset.high) {
        delete im.dataset.high
        im.src = a.thumb
      }
    }
  }, 160)
}
function changeZoom(z, px, py) {
  const p = board().pan,
    z0 = p.z
  px ??= p.width / 2
  py ??= p.height / 2
  p.z = clamp(z, 0.025, 6)
  p.x = px - ((px - p.x) * p.z) / z0
  p.y = py - ((py - p.y) * p.z) / z0
  applyPan()
}
const localPos = (e, el) => {
  const r = el.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function toWorld(e) {
  const p = board().pan,
    c = localPos(e, $('#stage'))
  return { x: (c.x - p.x) / p.z, y: (c.y - p.y) / p.z }
}
let wheelTimer
function boardWheel(e) {
  e.preventDefault()
  const p = board().pan,
    m = localPos(e, $('#stage'))
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.deltaMode !== 0 ||
    (!e.deltaX && Math.abs(e.deltaY) >= 90 && Math.abs(e.deltaY) % 10 === 0)
  )
    changeZoom(
      p.z * Math.exp(-clamp(e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.04 : 0.0018), -0.36, 0.36)),
      m.x,
      m.y,
    )
  else {
    p.x -= e.shiftKey ? e.deltaY : e.deltaX
    p.y -= e.shiftKey ? 0 : e.deltaY
    applyPan()
  }
  clearTimeout(wheelTimer)
  wheelTimer = setTimeout(save, 220)
}
function syncSelection() {
  const nt = $('#nodeTools')
  if (!nt) return
  const sel = selected(),
    single = sel.length === 1,
    v = sel[0]
  $$('.node').forEach((el) => el.classList.toggle('selected', selection.has(el.dataset.key)))
  nt.hidden = !sel.length
  nt.innerHTML =
    (single
      ? v.id
        ? btn('inspect', 'Expand', '查看原图与标注', '', v.key, 16) +
          btn('edit-node', 'NotebookPen', '编辑观察', '', v.key, 16) +
          btn('focus', 'Scan', '框选放大细节', '', v.key, 16)
        : btn('edit-node', 'Pencil', '编辑便签', '', v.key, 16)
      : btn('compare', 'Columns2', '并排对比')) +
    btn('color', 'Palette', '更换笔记颜色', '', '', 16) +
    sep +
    btn('remove-node', 'Trash2', '从画布移除', 'warn', '', 16)
  menuPosition()
  $('[data-act=undo]').disabled = !undos.length
  $('[data-act=redo]').disabled = !redos.length
}
function menuPosition() {
  const m = $('#nodeTools')
  if (!m || m.hidden) return
  const a = selected().at(-1)
  if (!a) return
  const { x, y, z, width, height } = board().pan,
    px = x + (a.x + W / 2) * z,
    py = y + a.y * z
  m.style.visibility =
    drag || px + (W * z) / 2 < 0 || px - (W * z) / 2 > width || py > height || py + rectFor(a).h * z < 0
      ? 'hidden'
      : 'visible'
  m.style.left = clamp(px - m.offsetWidth / 2, 5, width - m.offsetWidth - 5) + 'px'
  m.style.top = clamp(py - 58, 5, height - 60) + 'px'
}
function boardDown(e) {
  if (e.button === 2 || e.target.closest('button,.floatbar,.node-menu,[data-act]')) return
  const k = e.target.closest('.node')?.dataset.key,
    p = board().pan,
    at = toWorld(e),
    ctrl = e.shiftKey || e.metaKey || e.ctrlKey
  const type = space || e.button === 1 || tool === 'hand' ? 'pan' : k ? 'move' : 'box'
  if (tool === 'focus' && k && !space) {
    chooseTool('select')
    editNode(k, true)
    return
  }
  const old = new Set(selection)
  if (type === 'move') {
    if (ctrl && selection.has(k)) {
      selection.delete(k)
      syncSelection()
      return
    }
    if (!ctrl && !selection.has(k)) selection.clear()
    selection.add(k)
  } else if (type === 'box' && !ctrl) selection.clear()
  drag = {
    type,
    k,
    at,
    id: e.pointerId,
    sx: e.clientX,
    sy: e.clientY,
    ox: p.x,
    oy: p.y,
    orig: selected().map((n) => ({ n, x: n.x, y: n.y, el: worldEl(n.key) })),
    old,
    ctrl,
    changed: false,
  }
  $('#stage').setPointerCapture(e.pointerId)
  syncSelection()
}
function moveOnBoard(e) {
  if (!drag || drag.id !== e.pointerId || !$('#stage')) return
  const d = drag,
    p = board().pan,
    dx = e.clientX - d.sx,
    dy = e.clientY - d.sy
  if (!d.changed && Math.hypot(dx, dy) < 4) return
  if (!d.changed && d.type === 'move') historyMark()
  d.changed = true
  if (d.type === 'pan') {
    $('#stage').classList.add('moving')
    p.x = d.ox + dx
    p.y = d.oy + dy
    applyPan()
  } else if (d.type === 'move') {
    for (const a of d.orig) {
      a.n.x = Math.round(a.x + dx / p.z)
      a.n.y = Math.round(a.y + dy / p.z)
      a.el.style.left = a.n.x + 'px'
      a.el.style.top = a.n.y + 'px'
      a.el.classList.add('move')
    }
  } else {
    const cur = toWorld(e),
      x = Math.min(d.at.x, cur.x),
      y = Math.min(d.at.y, cur.y),
      w = Math.abs(dx / p.z),
      h = Math.abs(dy / p.z)
    const box = $('#boxpick')
    box.hidden = false
    Object.assign(box.style, {
      left: x * p.z + p.x + 'px',
      top: y * p.z + p.y + 'px',
      width: w * p.z + 'px',
      height: h * p.z + 'px',
    })
    selection = new Set(d.ctrl ? d.old : [])
    for (const n of board().nodes) {
      const r = rectFor(n)
      if (r.x + r.w >= x && r.x <= x + w && r.y + r.h >= y && r.y <= y + h) selection.add(n.key)
    }
    syncSelection()
  }
}
function doneOnBoard(e) {
  if (!drag || drag.id !== e.pointerId) return
  const d = drag
  drag = null
  if (!$('#stage')) return
  $('#stage').classList.remove('moving')
  $('#boxpick').hidden = true
  $$('.move').forEach((el) => el.classList.remove('move'))
  if (!d.changed && d.type === 'move' && !d.ctrl) {
    selection = new Set([d.k])
  }
  syncSelection()
  save()
}
function addIDs(ids) {
  const b = board(),
    dup = new Set(b.nodes.map((n) => n.id)),
    fresh = ids.filter((id) => !dup.has(id))
  let y = b.nodes.reduce(
    (m, n) => Math.max(m, n.y + (n.id ? (n.focus ? 640 : n.title || n.body ? 520 : 350) : 210) + GAP),
    b.q ? 80 : 0,
  )
  const pos = b.nodes.length,
    cols = Math.max(3, Math.ceil(Math.sqrt(fresh.length)))
  for (let i = 0; i < fresh.length; i++)
    b.nodes.push(node(fresh[i], (i % cols) * (W + GAP), y + Math.floor(i / cols) * 390, (i + pos) % 5))
  b.pan = null
  return fresh.length
}
function tidy() {
  const b = board(),
    cols = Math.max(3, Math.ceil(Math.sqrt(b.nodes.length)))
  historyMark()
  let y = b.q ? 80 : 0
  for (let i = 0; i < b.nodes.length; i += cols) {
    let h = 0
    for (let j = i; j < Math.min(i + cols, b.nodes.length); j++) {
      const n = b.nodes[j]
      n.x = (j - i) * (W + GAP)
      n.y = y
      h = Math.max(h, rectFor(n).h)
    }
    y += h + 56
  }
  b.pan = null
  selection.clear()
  render()
  save()
}
function removeNode() {
  if (!selection.size) return
  historyMark()
  const b = board()
  b.nodes = b.nodes.filter((n) => !selection.has(n.key))
  selection.clear()
  save()
  render()
  toast('已从画布移除，可按 ⌘ Z 撤销')
}
function noteEditor(old, position) {
  const b = board(),
    p = b.pan
  showDlg(
    `${mh(old ? '编辑便签' : '新建便签')}<form id="nf"><label>标题<input data-focus name="t" maxlength="100" value="${esc(old?.title)}" placeholder="观察或问题"></label><label>内容<textarea name="b" rows="5" placeholder="写下你的判断和依据">${esc(old?.body)}</textarea></label>${swatches(old?.c ?? 3)}<div class="row end"><button class="primary">保存便签</button></div></form>`,
  )
  $('#nf').onsubmit = (e) => {
    e.preventDefault()
    const d = new FormData(e.target)
    if (!d.get('t').trim() && !d.get('b').trim()) return toast('请填写标题或内容')
    historyMark()
    const n =
      old ||
      node(
        null,
        position?.x ?? (p.width * 0.5 - p.x) / p.z - W / 2,
        position?.y ?? (p.height * 0.5 - p.y) / p.z - 72,
      )
    Object.assign(n, { title: d.get('t'), body: d.get('b'), c: +d.get('color') })
    if (!old) b.nodes.push(n)
    selection = new Set([n.key])
    closeDlg()
    save()
    render()
  }
}
function swatches(c) {
  return `<div class="row swatches">${colors.map(([col], i) => `<label style="--sw:${col}"><input type="radio" name="color" value="${i}" aria-label="${['紫色', '蓝色', '绿色', '黄色', '粉色'][i]}" ${i === c ? 'checked' : ''}><span></span></label>`).join('')}</div>`
}
