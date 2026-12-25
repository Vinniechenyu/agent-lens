'use strict'
const $ = (s, el = document) => el.querySelector(s),
  $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const clamp = (v, min, max) => Math.max(min, Math.min(max, v)),
  uid = () => crypto.randomUUID(),
  copy = (o) => JSON.parse(JSON.stringify(o))
const icon = (name, size = 18) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" class="ico">${SYMBOLS[name] || ''}</svg>`
const btn = (a, i, t, cls = '', id = '', size = 18) =>
  `<button type="button" title="${esc(t)}" aria-label="${esc(t)}" class="icon ${cls}" data-act="${a}" data-id="${esc(id)}">${icon(i, size)}</button>`
const act = (a, i, t, cls = '', id = '') =>
  `<button type="button" class="${cls}" data-act="${a}" data-id="${esc(id)}">${i ? icon(i, 16) : ''}${esc(t)}</button>`
const sep = '<div class="sep"></div>',
  line = '<div class="line"></div>'
const opts = (items, chosen, first = '') =>
  (first ? `<option value="">${esc(first)}</option>` : '') +
  items.map((x) => `<option ${x === chosen ? 'selected' : ''} value="${esc(x)}">${esc(x)}</option>`).join('')
const brand =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true">\n  <path d="M10.5 3H8a5 5 0 0 0-5 5v2.5M21.5 3H24a5 5 0 0 1 5 5v2.5M29 21.5V24a5 5 0 0 1-5 5h-2.5M10.5 29H8a5 5 0 0 1-5-5v-2.5" fill="none" stroke="#202127" stroke-width="3.4" stroke-linecap="round"/>\n  <g transform="rotate(25 16 16)" fill="#202127">\n    <path d="M14.8 7.89a8.2 8.2 0 0 0 0 16.22Z"/>\n    <path d="M17.2 7.89a8.2 8.2 0 0 1 0 16.22Z"/>\n  </g>\n</svg>'
const productIcons = new Map(PRODUCT_NAMES.map((name, i) => [name.toLowerCase(), i]))
function logo(name, size = 20) {
  const initial = Array.from(name.trim())[0] || '?'
  return `<span class="mark monogram" aria-hidden="true" style="width:${size}px;height:${size}px;font-size:${Math.max(10, Math.floor(size * 0.6))}px">${esc(initial.toUpperCase())}</span>`
}
const SCENES = [
  '启动任务',
  '云端工作',
  '项目与协作',
  '执行过程',
  '结果与审阅',
  '自动化',
  '智能体',
  '技能管理',
  '插件与连接器',
  '偏好与权限',
  '产品与引导',
  '待归类',
]
const STORE = 'agent-lens.standalone.v1',
  records = new Map(),
  originals = new Map(),
  urlById = new Map()
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light'
  try {
    localStorage.setItem(STORE + '.theme', document.documentElement.dataset.theme)
  } catch {}
  for (const b of $$('[data-act=theme]'))
    b.setAttribute('aria-pressed', b.dataset.id === document.documentElement.dataset.theme)
}
try {
  applyTheme(localStorage.getItem(STORE + '.theme'))
} catch {
  applyTheme('light')
}
function themePicker() {
  return `<div class="theme-picker" role="group" aria-label="外观">${[
    ['light', 'Sun', '浅色'],
    ['dark', 'Moon', '深色'],
  ]
    .map(
      ([v, i, t]) =>
        `<button data-act="theme" data-id="${v}" aria-pressed="${v === document.documentElement.dataset.theme}" title="${t}" aria-label="${t}">${icon(i, 14)}</button>`,
    )
    .join('')}</div>`
}
const img = (id) => {
  const x = records.get(id)
  return x ? { ...x, ...state.edits[id] } : null
}
const all = () => Array.from(records.keys(), img)
const scenes = () => [
  ...new Set([
    ...SCENES,
    ...Object.values(state.edits)
      .map((a) => a.s)
      .filter(Boolean),
  ]),
]
const catalogNames = () =>
  [...new Set([...PRODUCT_NAMES, ...all().map((a) => a.p)])].sort((a, b) => a.localeCompare(b, 'en'))
function products() {
  const layout = arranged()
  return layout.groups.flatMap((g) => inGroup(g, layout))
}
const colors = [
  ['#8556ea', '#f0eaff', '#dcd0fc', '#9264ff10'],
  ['#3884ed', '#e6f1ff', '#c9defc', '#3686fc0b'],
  ['#16a480', '#e1f6ee', '#bfe7d8', '#1db3890e'],
  ['#d6980d', '#fff4ca', '#f1df95', '#ffe24912'],
  ['#d56589', '#ffe9f1', '#f2c9da', '#ee4b620c'],
]
const styleOf = (c) => {
  const [tone, tint, edge, wash] = colors[c] || colors[0]
  return `--tone:${tone};--tint:${tint};--edge:${edge};--wash:${wash}`
}
let state,
  mode = 'home',
  tool = 'select',
  space = false,
  drag = null,
  currentDetail = null,
  selection = new Set(),
  picked = new Set(),
  undos = [],
  redos = [],
  filter = {},
  db,
  toastTimer,
  compareState,
  returnMode = 'board',
  busy = false
function node(id, x, y, c = 0, title = '', body = '', focus = null) {
  return { key: uid(), id, x, y, c, title, body, focus }
}
function makeBoard(name) {
  return { id: uid(), name, q: '', nodes: [], result: '', ico: 'PanelsTopLeft', pan: null }
}
const board = () => state.boards.find((b) => b.id === state.active) || state.boards[0]
const selected = () => board().nodes.filter((n) => selection.has(n.key))
const byKey = (k) => board().nodes.find((n) => n.key === k)
function toast(s, ms = 2800) {
  clearTimeout(toastTimer)
  $('#snack').textContent = s
  $('#snack').hidden = false
  toastTimer = setTimeout(() => ($('#snack').hidden = true), ms)
}
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state))
  } catch {
    toast('浏览器无法保存更改，请导出工作区备份。', 6500)
  }
}
function historyMark() {
  undos.push(copy(state))
  if (undos.length > 70) undos.shift()
  redos.length = 0
}
function undo(redo = false) {
  const list = redo ? redos : undos
  if (!list.length) return
  ;(redo ? undos : redos).push(copy(state))
  state = list.pop()
  selection.clear()
  save()
  mode = 'board'
  render()
}
function hideMenu() {
  $('#pop').hidden = true
}
function popup(target, html) {
  const p = $('#pop'),
    r = target.getBoundingClientRect()
  p.innerHTML = html
  p.hidden = false
  p.style.left = clamp(r.left, 8, innerWidth - p.offsetWidth - 8) + 'px'
  p.style.top =
    (r.bottom + 6 + p.offsetHeight > innerHeight ? r.top - p.offsetHeight - 6 : r.bottom + 6) + 'px'
}
const modal = $('#modal')
function showDlg(content, cls = '', labelId = '') {
  if (labelId) modal.setAttribute('aria-labelledby', labelId)
  else modal.removeAttribute('aria-labelledby')
  currentDetail = null
  modal.className = cls
  modal.innerHTML = content
  if (!modal.open) modal.showModal()
  const f = $('[data-focus]', modal)
  if (f) {
    f.focus()
    f.select?.()
  }
}
const closeDlg = () => {
  modal.close()
  modal.innerHTML = ''
  currentDetail = null
}
const xBtn = () => btn('close', 'X', '关闭')
const mh = (title) => `<div class="row modal-head"><h2 class="grow">${esc(title)}</h2>${xBtn()}</div>`
function editBoard(fresh = false, ids = []) {
  const b = board()
  showDlg(
    `${mh(fresh ? '新建画布' : '编辑画布')}<form id="editB"><label>画布名称<input data-focus name="bn" maxlength="42" value="${esc(fresh ? '' : b.name)}" placeholder="例如，任务中断与恢复" required></label><label>研究问题<input name="q" maxlength="55" value="${esc(fresh ? '' : b.q)}" placeholder="想通过这些截图回答什么问题？"></label><label>对比结论<textarea rows="4" name="r" placeholder="记录差异、设计启发或待验证的问题">${esc(fresh ? '' : b.result)}</textarea></label><div class="row end">${act('close', '', '取消', 'outline')}<button class="primary">${fresh ? '创建画布' : '保存'}</button></div></form>`,
  )
  $('#editB').onsubmit = (e) => {
    e.preventDefault()
    const form = new FormData(e.target),
      name = form.get('bn').trim()
    if (!name) return
    historyMark()
    if (fresh) {
      const n = makeBoard(name)
      state.boards.unshift(n)
      state.active = n.id
    }
    const cur = board()
    cur.name = name
    cur.q = form.get('q').trim()
    cur.result = form.get('r').trim()
    if (ids.length) addIDs(ids, false)
    else if (!fresh) cur.pan = null
    picked.clear()
    closeDlg()
    toBoard(cur.id)
  }
}
function toBoard(id = state.active) {
  state.active = id
  mode = 'board'
  tool = 'select'
  space = false
  selection.clear()
  picked.clear()
  save()
  render()
}
function removeBoard() {
  const b = board()
  showDlg(
    `${mh('移除画布')}<p>移除「${esc(b.name)}」及其笔记？图库和桌面原件会保留。</p><div class="row end">${act('close', '', '取消', 'outline')}${act('remove-board-ok', '', '移除画布', 'warn outline')}</div>`,
  )
}
function exportMenu(target) {
  popup(
    target,
    `${mode === 'board' || mode === 'compare' ? act('markdown', 'FileText', '导出分析笔记 .md') + line : ''}${act('backup', 'Download', '备份整个工作区')}${act('restore', 'Upload', '恢复工作区备份')}`,
  )
}
const foldedSections = new Set()
try {
  const saved = JSON.parse(localStorage.getItem(STORE + '.folded'))
  if (Array.isArray(saved)) for (const key of saved) if (typeof key === 'string') foldedSections.add(key)
} catch {}
function setFolded(key, folded) {
  if (folded) foldedSections.add(key)
  else foldedSections.delete(key)
  const content = document.getElementById('items-' + key)
  if (content) {
    content.hidden = folded
    content.previousElementSibling
      .querySelector('.section-toggle')
      .setAttribute('aria-expanded', String(!folded))
  }
  try {
    localStorage.setItem(STORE + '.folded', JSON.stringify([...foldedSections]))
  } catch {}
}
function sectionBlock(key, title, extra, content, count = null, group = '') {
  const open = !foldedSections.has(key)
  const toggle = `<span class="section-glyph">${group ? icon('Folder', 16) : ''}${icon('ChevronDown', group ? 15 : 12)}</span>`
  const amount = count === null ? '' : `<span class="count">${group ? count : '(' + count + ')'}</span>`
  return `<div class="${group ? 'group-heading' : 'label'} row"${group ? ' data-drop-group="' + esc(group) + '"' : ''}>
 <button type="button" class="section-toggle" data-act="toggle-section" data-id="${key}" aria-controls="items-${key}" aria-expanded="${open}" aria-label="${esc(title)}">
  ${group ? toggle : ''}<span class="truncate">${esc(title)}</span>${amount}${group ? '' : toggle}
 </button>${extra}</div>
 <div id="items-${key}" class="section-items" ${open ? '' : 'hidden'}>${content}</div>`
}
function renderSide() {
  const b = board(),
    arr = all(),
    counts = new Map()
  arr.forEach((a) => counts.set(a.p, (counts.get(a.p) || 0) + 1))
  const nav = (a, i, text, n = '', on = false, id = '', cls = '') =>
    `<button data-act="${a}" data-id="${esc(id)}" class="nav ${cls} ${on ? 'on' : ''}" title="${esc(text)}">${i}<span class="grow truncate">${esc(text)}</span><span class="num">${n}</span></button>`
  const left = $('.nav-scroll')?.scrollTop || 0
  const layout = arranged(),
    lib = mode === 'library'
  $('#side').innerHTML =
    `<div class="brand row">${brand}<div class="grow">Agent Lens</div>${btn('fold', 'PanelLeftClose', '收起侧栏', 'tiny muted', '', 17)}</div>
 <button data-act="search" class="searchbar">${icon('Search', 15)}搜索截图…<span class="grow"></span><kbd>⌘</kbd><kbd>K</kbd></button>
 <div class="nav-scroll scroll">
 ${nav('home', icon('House'), '首页', '', mode === 'home')}
 ${nav('library', icon('Images'), '全部截图', arr.length, lib && !filter.p && !filter.fav && !filter.pending)}
 ${nav('matrix', icon('Grid2X2'), '场景矩阵', '', mode === 'matrix')}
 ${nav('stars', icon('Star'), '我的收藏', state.stars.length || '', lib && filter.fav)}
 ${PRODUCT_NAMES.length ? nav('updates', icon('TrendingUp'), '产品动态', '', mode === 'updates') : ''}
 ${arr.some((a) => a.s === '待归类') ? nav('pending', icon('Inbox'), '待归类', arr.filter((a) => a.s === '待归类').length, lib && filter.pending) : ''}
 ${sectionBlock('boards', '分析画布', btn('new', 'Plus', '新建画布', 'tiny', '', 16), state.boards.map((v) => nav('board', '', v.name, '', (mode === 'board' || (mode === 'compare' && returnMode === 'board')) && v.id === b.id, v.id)).join(''))}
 ${sectionBlock(
   'products',
   '产品',
   btn('add-group', 'FolderPlus', '新建产品分组', 'tiny', '', 16),
   groupRows(layout, (p) =>
     nav('product', logo(p, 18), p, counts.get(p), lib && filter.p === p, p, 'product'),
   ),
   layout.groups.reduce((n, g) => n + g.items.length, 0),
 )}
 </div><div class="footer">
  ${act('import', 'FolderSync', '更新图库', 'grow')}
  <div class="row footer-tools">${themePicker()}${act('export', 'Download', '导出', 'outline')}<span class="grow"></span>${btn('help', 'CircleHelp', '使用说明与快捷键')}</div>
 </div>`
  $('.nav-scroll').scrollTop = left
}
function renderBar() {
  $('#layout').dataset.surface = mode
  const b = board(),
    onBoard = mode === 'board',
    cmp = mode === 'compare',
    mat = mode === 'matrix'
  const title =
    mode === 'home'
      ? '首页'
      : mode === 'updates'
        ? '产品动态'
        : mat
          ? '场景矩阵'
          : filter.fav
            ? '我的收藏'
            : filter.pending
              ? '待归类'
              : filter.p || (filter.forCompare ? '选择对比截图' : '全部截图')
  const back = cmp && returnMode === 'library'
  const profile = mode === 'library' && filter.p ? productProfile(filter.p) : null
  $('#bar').classList.toggle('product-bar', !!profile)
  $('#bar').innerHTML =
    ($('#layout').classList.contains('fold')
      ? btn('fold', innerWidth <= 815 ? 'Menu' : 'PanelLeftOpen', '展开侧栏')
      : '') +
    (back
      ? act('back-compare', 'ChevronLeft', '返回图库', 'outline')
      : onBoard || cmp
        ? `<button data-act="board-menu" class="title"><span class="truncate">${esc(b.name)}</span>${icon('ChevronDown', 16)}</button>`
        : profile
          ? productHeading(profile, title)
          : `<div class="row panel-title">${mode === 'library' && filter.p ? logo(filter.p, 23) : ''}<h2 class="truncate">${esc(title)}</h2></div>`) +
    '<div class="grow bar-space"></div>' +
    (onBoard || (cmp && !back)
      ? `<div class="switch">${act('canvas', 'PanelsTopLeft', '画布', onBoard ? 'chosen' : '')}${act('compare', 'Columns2', '并排对比', cmp ? 'chosen' : '')}</div>${sep}`
      : '') +
    (mode === 'home'
      ? ''
      : onBoard
        ? act('add', 'Plus', '添加截图', 'primary')
        : cmp
          ? back
            ? act('save-compare', 'Plus', '保存为画布', 'primary')
            : act('add', 'Plus', '添加截图', 'primary')
          : act('import', 'FolderInput', '导入截图', 'primary'))
}
function render() {
  hideMenu()
  renderSide()
  renderBar()
  if (mode === 'home') showHome()
  else if (mode === 'board') showBoard()
  else if (mode === 'updates') showUpdates()
  else if (mode === 'matrix') showMatrix()
  else if (mode === 'library') showLibrary()
  else showCompare()
}
