const storeName = 'items'
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(STORE + '.images', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(storeName, { keyPath: 'id' })
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      db = req.result
      const res = db.transaction(storeName).objectStore(storeName).getAll()
      res.onsuccess = () => {
        for (const x of res.result) register(x)
        resolve()
      }
      res.onerror = () => reject(res.error)
    }
  })
}
function register(entry) {
  if (entry.meta && !records.has(entry.id)) records.set(entry.id, entry.meta)
  if (!entry.blob) return
  if (urlById.has(entry.id)) {
    URL.revokeObjectURL(urlById.get(entry.id))
    urlById.delete(entry.id)
  }
  originals.set(entry.id, entry.blob)
}
function persist(entries) {
  if (!db) throw Error('无法写入浏览器图库，请用普通窗口打开')
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    for (const entry of entries) tx.objectStore(storeName).put(entry)
    tx.oncomplete = () => {
      entries.forEach(register)
      resolve()
    }
    tx.onabort = () => reject(Error('保存失败，请检查磁盘空间与浏览器权限'))
  })
}
function src(a, big) {
  if (!big) return a.thumb
  if (originals.has(a.id)) {
    if (!urlById.has(a.id)) urlById.set(a.id, URL.createObjectURL(originals.get(a.id)))
    return urlById.get(a.id)
  }
  return a.thumb
}
document.addEventListener(
  'error',
  (e) => {
    const im = e.target
    if (!(im instanceof HTMLImageElement) || !im.dataset.fallback) return
    const a = img(im.dataset.fallback)
    if (!a || im.getAttribute('src') === a.thumb) return
    im.src = a.thumb
    if (im.id === 'full') {
      const warning = $('#file-error')
      warning.hidden = false
    }
  },
  true,
)
function promptImport() {
  showDlg(
    `${mh('更新图库')}<p>图片仅保存在当前浏览器。相同图片会跳过。</p>
 <div class="row choices">${act('dir', 'FolderSync', '选择文件夹', 'primary')}${act('files', 'Images', '选择图片', 'outline')}</div>
 <div class="line"></div><p class="sm">建议将新截图放进「产品名 / 日期 · 主题」。新增图从路径提取产品和日期，场景可在「待归类」里批量补充。</p>
 ${act('restore', 'ArchiveRestore', '恢复工作区备份', 'outline')}`,
    'dialog-info',
  )
}
function dateFrom(path) {
  const m = path.match(/(20\d{2})[-_/年.]?([01]\d)[-_/月.]?([0-3]\d)/)
  if (m) {
    const day = m.slice(1).join('-')
    if (!Number.isNaN(Date.parse(day))) return day
  }
  return ''
}
const cleanName = (s) => s.replace(/\s*[-_· ]*(?:20\d\d[-_ .]?)?\d{2}[-_. ]?\d{2}(?:[-_ .·].*)?$/, '').trim()
function productFrom(path) {
  const dirs = path.split('/'),
    file = dirs.pop(),
    known = products()
  const matched = dirs.find((d) => known.some((p) => p.toLowerCase() === d.toLowerCase()))
  if (matched) return known.find((p) => p.toLowerCase() === matched.toLowerCase())
  const group = dirs.length > 1 && !/^20\d{2}/.test(dirs[1]) ? dirs[1] : dirs[0]
  const name =
    group && !/^20\d\d|^日期待确认/.test(group)
      ? cleanName(group)
      : file.split(/_界面截图_|_截图_|[-_ ]20\d{2}/)[0]
  const hit = known.find(
    (p) => name?.toLowerCase().startsWith(p.toLowerCase()) || file.toLowerCase().startsWith(p.toLowerCase()),
  )
  if (hit) return hit
  if (name && name !== file && !/^screenshot|^截[屏图]/i.test(name)) return name.slice(0, 48)
  return (mode === 'library' && filter.p) || '未指定产品'
}
const digest = async (file) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
async function thumbnail(blob) {
  const u = URL.createObjectURL(blob)
  try {
    const pic = new Image()
    pic.src = u
    await pic.decode()
    const w = pic.naturalWidth,
      h = pic.naturalHeight,
      k = Math.min(1, 840 / w, 640 / h)
    if (!w || !h) throw Error('图片尺寸无效')
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w * k))
    c.height = Math.max(1, Math.round(h * k))
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(pic, 0, 0, c.width, c.height)
    return { w, h, thumb: c.toDataURL('image/webp', 0.84) }
  } finally {
    URL.revokeObjectURL(u)
  }
}
async function importFiles(raw, drop = false) {
  if (busy) return
  const files = Array.from(raw).filter(
    (f) => /\.(png|jpg|jpeg|webp|avif)$/i.test(f.name) && !/(^|\/)\./.test(f.webkitRelativePath || f.name),
  )
  if (!files.length) {
    closeDlg()
    return toast('没有可导入的图片')
  }
  if (!db) {
    closeDlg()
    return toast('当前浏览器未提供本地存储，请用 Chrome 普通窗口打开。', 5500)
  }
  busy = true
  let imported = [],
    skipped = 0,
    failed = 0,
    entries = [],
    known = new Set(records.keys()),
    relinked = new Set()
  showDlg(
    `<h2>正在本机比对文件</h2><p id="counting"></p><progress max="${files.length}" value="0"></progress>`,
    'dialog-info',
  )
  try {
    for (const [i, f] of files.entries()) {
      $('#counting').textContent = i + 1 + ' / ' + files.length
      $('progress').value = i + 1
      try {
        const id = await digest(f),
          path = f.webkitRelativePath || f.name
        if (known.has(id)) {
          const meta = records.get(id)
          if (meta && !meta.added && !originals.has(id) && !relinked.has(id)) {
            entries.push({ id, meta, blob: f.slice(0, f.size, f.type) })
            relinked.add(id)
          } else skipped++
        } else {
          const meta = {
            id,
            ...(await thumbnail(f)),
            path,
            p: productFrom(path),
            date: dateFrom(f.name) || dateFrom(path),
            s: '待归类',
            t: f.name.replace(/\.[^.]+$/, ''),
            k: '',
            added: true,
          }
          entries.push({ id, meta, blob: f.slice(0, f.size, f.type) })
          imported.push(id)
          known.add(id)
        }
      } catch {
        failed++
      }
    }
    if (entries.length) await persist(entries)
    closeDlg()
    if (imported.length) {
      if (drop && mode === 'board') {
        historyMark()
        addIDs(imported)
        toBoard()
      } else library({ ids: imported }, true)
    } else renderSide()
    toast(
      `新增 ${imported.length} 张${relinked.size ? '，补全 ' + relinked.size + ' 张原图' : ''}，跳过 ${skipped} 张重复图${failed ? '，无法读取 ' + failed + ' 张' : ''}`,
      5000,
    )
  } catch (err) {
    closeDlg()
    toast(err.message, 5500)
  } finally {
    busy = false
  }
}
const download = (data, name, mime) => {
  const u = URL.createObjectURL(new Blob([data], { type: mime })),
    a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 30000)
}
function markdown() {
  const b = board(),
    fromLibrary = mode === 'compare' && returnMode === 'library',
    name = fromLibrary ? (compareState.groups ? filter.s + ' · 产品对比' : '所选截图对比') : b.name
  const list = mode === 'compare' ? compareState.items : b.nodes,
    txt = ['# ' + name, '']
  if (!fromLibrary && b.q) txt.push('## ' + b.q, '')
  if (!fromLibrary && b.result) txt.push('## 对比结论', '', b.result, '')
  txt.push('## 截图与观察', '')
  for (const n of list) {
    const a = img(n.id)
    if (!a) {
      txt.push('### ' + (n.title || '便签'), '', n.body, '')
      continue
    }
    txt.push(
      '### ' + a.p + ' · ' + (a.date || '日期待确认') + ' · ' + a.s,
      '',
      n.title ? '**' + n.title + '**' : a.t,
      '',
    )
    if (n.body) txt.push(n.body, '')
    if (a.memo) txt.push('图库笔记　' + a.memo, '')
    if (n.focus)
      txt.push(
        '局部位置（左、上、宽、高）　' + n.focus.map((k) => Math.round(k * 1000) / 10 + '%').join(' / '),
        '',
      )
    txt.push('导入文件　' + a.t, '')
  }
  download(txt.join('\n'), name.replace(/[\\/:*?"<>|]/g, '-') + '.md', 'text/markdown;charset=utf-8')
}
const readData = (f) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(f)
  })
async function backup() {
  toast('正在准备工作区备份…')
  const images = []
  for (const [id, f] of originals) {
    const a = records.get(id)
    images.push({
      id,
      meta: a.added ? { path: a.path, p: a.p, t: a.t, date: a.date } : null,
      data: await readData(f),
    })
  }
  const catalog = [...records.values()].filter((a) => !a.added)
  download(
    JSON.stringify({ format: 'agent-atlas-v1', state, images, catalog }),
    'Agent Lens ' + new Date().toISOString().slice(0, 10) + '.json',
    'application/json',
  )
  toast('已导出画布、标注、缩略图与本机导入的图片。请另行保留桌面原件。', 4500)
}
function validated(raw) {
  const str = (s) => (typeof s === 'string' ? s : ''),
    num = (x, l = -1e7, h = 1e7) => (Number.isFinite(x) ? clamp(x, l, h) : 0)
  if (raw?.v !== 1 || !Array.isArray(raw.boards) || !raw.boards.length) throw Error('工作区格式无效')
  const b = raw.boards.map((a) => ({
    id: str(a.id),
    name: str(a.name),
    q: str(a.q),
    result: str(a.result),
    ico: ['Cloud', 'Clock3', 'Blocks', 'History', 'PanelsTopLeft'].includes(a.ico) ? a.ico : 'PanelsTopLeft',
    pan:
      a.pan && a.pan.z > 0 && [a.pan.x, a.pan.y, a.pan.z, a.pan.width, a.pan.height].every(Number.isFinite)
        ? a.pan
        : null,
    nodes: a.nodes.map((n) => ({
      key: str(n.key),
      id: /^[a-f0-9]{64}$/.test(n.id) ? n.id : null,
      x: num(n.x),
      y: num(n.y),
      c: Math.floor(num(n.c, 0, 4)),
      title: str(n.title),
      body: str(n.body),
      focus:
        Array.isArray(n.focus) &&
        n.focus.length === 4 &&
        n.focus.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
        n.focus[2] > 0 &&
        n.focus[3] > 0
          ? n.focus
          : null,
    })),
  }))
  const edits = {}
  for (const [id, x] of Object.entries(raw.edits || {}))
    if (/^[a-f0-9]{64}$/.test(id))
      edits[id] = Object.fromEntries(
        ['p', 'date', 's', 't', 'memo'].filter((k) => typeof x[k] === 'string').map((k) => [k, x[k]]),
      )
  return {
    v: 1,
    boards: b,
    productLayout: cleanLayout(raw.productLayout),
    active: b.some((v) => v.id === raw.active) ? raw.active : b[0].id,
    edits,
    stars: (raw.stars || []).filter((id) => /^[a-f0-9]{64}$/.test(id)),
  }
}
let pendingRestore
function restoredThumbnail(a) {
  if (
    !/^[0-9a-f]{64}$/.test(a.id) ||
    typeof a.thumb !== 'string' ||
    !/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(a.thumb) ||
    ![a.w, a.h].every((n) => Number.isSafeInteger(n) && n > 0)
  )
    throw Error('无效的缩略图')
  const text = (k) => (typeof a[k] === 'string' ? a[k] : '')
  return {
    id: a.id,
    w: a.w,
    h: a.h,
    thumb: a.thumb,
    path: text('path'),
    p: text('p'),
    date: text('date'),
    t: text('t'),
    s: text('s'),
    k: text('k'),
    trim: !!a.trim,
  }
}
async function restore(file) {
  const raw = JSON.parse(await file.text())
  if (raw.format !== 'agent-atlas-v1') throw Error('请使用 Agent Lens 备份')
  const data = validated(raw.state),
    list = [],
    thumbs = new Map()
  for (const seed of raw.catalog || []) {
    const meta = restoredThumbnail(seed)
    if (!records.has(meta.id)) thumbs.set(meta.id, meta)
  }
  for (const x of raw.images) {
    if (originals.has(x.id)) continue
    if (!/^data:(image\/(jpeg|png|webp|avif)|application\/octet-stream)?;base64,/.test(x.data))
      throw Error('图片格式无效')
    const blob = new Blob([Uint8Array.from(atob(x.data.split(',')[1]), (s) => s.charCodeAt(0))], {
      type: x.data.slice(5, x.data.indexOf(';')),
    })
    if ((await digest(blob)) !== x.id) throw Error('备份图片不完整')
    const m = x.meta,
      meta =
        thumbs.get(x.id) ||
        records.get(x.id) ||
        (m
          ? {
              id: x.id,
              added: true,
              path: String(m.path),
              p: String(m.p),
              date: String(m.date),
              s: '待归类',
              t: String(m.t),
              ...(await thumbnail(blob)),
            }
          : null)
    if (!meta) continue
    thumbs.delete(x.id)
    list.push({ id: x.id, meta, blob })
  }
  for (const [id, meta] of thumbs) list.push({ id, meta })
  const info = thumbs.size
    ? '将添加 ' + thumbs.size + ' 张缩略图，可通过「更新图库」选择原文件夹补全原图。'
    : ''
  const available = new Set([...records.keys(), ...list.map((a) => a.id)])
  if (data.boards.some((b) => b.nodes.some((n) => n.id && !available.has(n.id))))
    throw Error('备份引用的图片不完整')
  pendingRestore = { data, list }
  showDlg(
    `${mh('恢复工作区')}<p>备份中有 ${data.boards.length} 张画布。${info}恢复将替换当前画布和标注，现有图片会保留。可用 ⌘ Z 撤销。</p><div class="row end">${act('close', '', '取消', 'outline')}${act('restore-ok', '', '恢复备份', 'primary')}</div>`,
  )
}
