function editNode(key, focus = false) {
  const n = byKey(key)
  if (!n) return
  if (!n.id) return noteEditor(n)
  preview(n.id, n, focus)
}
function preview(id, n = null, focus = false) {
  const a = img(id)
  if (!a) return
  const fav = state.stars.includes(id)
  showDlg(
    `<div class="preview-header row">${logo(a.p, 22)}<h2 class="truncate">${esc(a.p)}</h2><span class="date">${esc(a.date)}</span><span class="grow"></span>
 ${btn('star', 'Star', fav ? '取消收藏' : '收藏', fav ? 'gold' : '', id)}
 ${!n && mode === 'library' ? btn('prev-image', 'ChevronLeft', '上一张  ←') + btn('next-image', 'ChevronRight', '下一张  →') : ''}
 ${sep}${xBtn()}</div>
 <div class="preview-body">
 <div class="image-wrap"><div id="lightbox"><div id="canvasImage"><img src="${src(a, true)}" alt="${esc(a.t)}" data-fallback="${a.id}" id="full"><div id="highlight" hidden></div></div><div id="file-error" hidden>原图访问受限，当前显示缩略图。可通过「更新图库」重新选择文件夹。</div></div>
 <div class="row detail-tools">${btn('dminus', 'Minus', '缩小')}<button type="button" class="icon" id="dzoom" data-act="dactual" aria-label="按实际大小查看" title="按实际大小查看">100%</button>${btn('dplus', 'Plus', '放大')}${btn('dfit', 'Maximize', '适应窗口')}${n ? sep + act('draw', 'Scan', '框选放大') + btn('unfocus', 'Eraser', '清除放大框') : ''}</div></div>
 <form id="detail"><div class="d-content scroll">
 ${n ? `<h3>画布观察</h3><label>标题<input maxlength="100" name="title" value="${esc(n.title)}" placeholder="这处设计有什么特点？"></label><label>观察笔记<textarea name="body" rows="4" placeholder="记录看得见的差别">${esc(n.body)}</textarea></label>${swatches(n.c)}${line}` : ''}
 <h3>截图信息</h3>${pList()}<label>产品<input list="prods" name="p" required maxlength="48" value="${esc(a.p)}"></label>
 <label>场景<input list="scenes" name="s" required maxlength="48" value="${esc(a.s)}"></label>
 <label>截图标题<input name="t" required maxlength="100" value="${esc(a.t)}"></label>
 <label>采集日期<input name="date" type="date" value="${esc(a.date)}"></label>
 <label>图库笔记<textarea name="memo" rows="3" placeholder="标签、版本或补充信息">${esc(a.memo)}</textarea></label>
 ${line}<p class="sm quiet">${a.w} × ${a.h} · ${a.added || originals.has(id) ? '本机导入' : '备份缩略图'}</p>
 <p class="path">${esc(a.path)}</p>

 ${a.k ? `<details><summary>识别到的界面词</summary><p class="sm">${esc(a.k)}</p></details>` : ''}
 </div><div class="row detail-footer">${!n && mode === 'library' ? act('toggle-detail', 'Check', picked.has(a.id) ? '取消选中' : '选中截图', 'outline', a.id) : act('close', '', '取消', 'outline')}<div class="grow"></div><button class="primary">保存</button></div></form></div>`,
    'preview',
  )
  const d = (currentDetail = { id, n, focus: n?.focus?.slice() || null, z: 1, x: 0, y: 0, draw: focus })
  const box = $('#lightbox'),
    can = $('#canvasImage'),
    form = $('#detail')
  if (!n && mode === 'library') {
    $('[data-act=prev-image]').disabled = visible.indexOf(id) === 0
    $('[data-act=next-image]').disabled = visible.indexOf(id) === visible.length - 1
  }
  function at(e) {
    const r = can.getBoundingClientRect()
    return [clamp((e.clientX - r.x) / r.width, 0, 1), clamp((e.clientY - r.y) / r.height, 0, 1)]
  }
  box.onpointerdown = (e) => {
    box.setPointerCapture(e.pointerId)
    const st = at(e),
      x = d.x,
      y = d.y,
      prev = d.focus
    box.onpointermove = (m) => {
      if (d.draw) {
        const cur = at(m)
        d.focus = [
          Math.min(st[0], cur[0]),
          Math.min(st[1], cur[1]),
          Math.abs(st[0] - cur[0]),
          Math.abs(st[1] - cur[1]),
        ]
      } else {
        d.x = x + m.clientX - e.clientX
        d.y = y + m.clientY - e.clientY
      }
      detailPaint()
    }
    box.onlostpointercapture = () => {
      box.onpointermove = null
      if (d.draw && d.focus !== prev) {
        if (d.focus[2] < 0.015 || d.focus[3] < 0.015) d.focus = prev
        else d.draw = false
        detailPaint()
      }
    }
  }
  box.onwheel = (e) => {
    e.preventDefault()
    const r = box.getBoundingClientRect()
    detailZoom(
      Math.exp(-clamp(e.deltaY * 0.004, -0.35, 0.35)),
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
    )
  }
  box.ondblclick = (e) => {
    if (d.draw) return
    const r = box.getBoundingClientRect()
    detailZoom(
      d.z > 1 ? 0 : Math.max(2, 1 / d.fit),
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
    )
  }
  detailPaint()
  form.onsubmit = (e) => {
    e.preventDefault()
    const val = new FormData(form)
    let patch = {}
    for (const key of ['p', 's', 't', 'date', 'memo']) patch[key] = val.get(key).trim()
    if (!patch.p || !patch.s || !patch.t) return
    historyMark()
    state.edits[id] = patch
    if (n) {
      const prior = !!n.focus
      Object.assign(n, {
        title: val.get('title').trim(),
        body: val.get('body').trim(),
        focus: d.focus,
        c: +val.get('color'),
      })
      if (prior !== !!n.focus) board().pan = null
    }
    closeDlg()
    save()
    render()
  }
}
function detailZoom(f, px = 0, py = 0) {
  const d = currentDetail,
    newZ = clamp(d.z * f, 1, Math.max(10, 1 / d.fit))
  d.x = px - ((px - d.x) * newZ) / d.z
  d.y = py - ((py - d.y) * newZ) / d.z
  d.z = newZ
  if (!f || newZ === 1) d.x = d.y = 0
  detailPaint()
}
function detailPaint() {
  const d = currentDetail
  if (!d) return
  const a = img(d.id),
    box = $('#lightbox'),
    cw = box.clientWidth,
    ch = box.clientHeight
  d.fit = Math.max(0.001, Math.min(1, (cw - 34) / a.w, (ch - 34) / a.h))
  const scale = d.fit * d.z,
    w = a.w * scale,
    h = a.h * scale
  const dx = Math.max(0, (w - cw) / 2 + 16),
    dy = Math.max(0, (h - ch) / 2 + 16)
  d.x = clamp(d.x, -dx, dx)
  d.y = clamp(d.y, -dy, dy)
  Object.assign($('#canvasImage').style, {
    left: Math.round((cw - w) / 2 + d.x) + 'px',
    top: Math.round((ch - h) / 2 + d.y) + 'px',
    width: w + 'px',
    height: h + 'px',
  })
  $('#dzoom').textContent = Math.round(scale * 100) + '%'
  box.classList.toggle('draw', d.draw)
  $('[data-act=draw]')?.classList.toggle('on', d.draw)
  const rect = $('#highlight')
  rect.hidden = !d.focus
  if (d.focus) {
    const [x, y, fw, fh] = d.focus
    Object.assign(rect.style, {
      left: x * 100 + '%',
      top: y * 100 + '%',
      width: fw * 100 + '%',
      height: fh * 100 + '%',
    })
  }
}
function help() {
  showDlg(
    `${mh('使用说明')}<div class="help-list">${[
      ['搜索截图', '⌘ K'],
      ['选择、拖动或框选', 'V'],
      ['平移画布', '按住空格拖动 / H'],
      ['缩放画布', '滚轮 / 触控板捏合'],
      ['查看原图、编辑观察', '双击截图'],
      ['放大截图局部', '选中后按 F'],
      ['添加便签', 'N'],
      ['适应全部内容', '0'],
      ['撤销 / 重做', '⌘ Z / ⇧ ⌘ Z'],
    ]
      .map(([a, b]) => `<span>${a}</span><kbd>${b}</kbd>`)
      .join('')}</div>${line}
 <p>在图库中单击选图，可跨产品继续选择。双击或点击放大图标查看详情。画布里可按住 Shift 多选，再点「并排对比」。</p>
 <p>新增图片按目录和日期归档，可在「待归类」中批量标注。</p>
 <p>画布、标注和导入的图片保存在当前浏览器。换浏览器、移动 HTML 或清理浏览器数据前，请在「导出」中备份工作区。</p>`,
    'dialog-info',
  )
}
