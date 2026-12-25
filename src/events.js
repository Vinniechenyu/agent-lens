function returnFromCompare() {
  if (returnMode === 'library') {
    mode = 'library'
    render()
  } else toBoard()
}
function addPicked() {
  if (!picked.size) return
  historyMark()
  const count = addIDs([...picked])
  toBoard()
  toast(count ? '已加入 ' + count + ' 张截图' : '所选截图已在当前画布')
}
function run(action, id = '', target = null) {
  const b = board(),
    c = compareState
  if (action !== 'board-menu' && action !== 'export') hideMenu()
  switch (action) {
    case 'home':
      mode = 'home'
      render()
      break
    case 'toggle-section':
      setFolded(id, !foldedSections.has(id))
      break
    case 'home-compare':
      if (picked.size >= 2 && picked.size <= 24) startCompare(true)
      else library({ forCompare: true })
      break
    case 'home-boards':
      showAllBoards = !showAllBoards
      showHome()
      break
    case 'home-updates':
      updatesFilter = { onlyPins: false, company: '' }
      mode = 'updates'
      render()
      break
    case 'theme':
      applyTheme(id)
      break
    case 'update-style':
      updatesStyle = id === 'list' ? 'list' : 'grid'
      try {
        localStorage.setItem(STORE + '.updates', updatesStyle)
      } catch {}
      showUpdates()
      break
    case 'update-scope':
      updatesFilter.onlyPins = id === 'pinned'
      showUpdates()
      break
    case 'clear-updates':
      updatesFilter = { onlyPins: false, company: '' }
      showUpdates()
      break
    case 'search':
      library()
      $('#q').focus()
      break
    case 'library':
    case 'clearfilter':
      library()
      break
    case 'product':
      library({ p: id })
      break
    case 'updates':
      mode = 'updates'
      render()
      break
    case 'product-history':
      productHistory(id || filter.p)
      break
    case 'order-options':
      orderOptions(id, target)
      break
    case 'pin-product':
      pinProduct(id, fromOrderControl(target))
      break
    case 'add-group':
      groupForm('', id, fromOrderControl(target))
      break
    case 'edit-group':
      groupForm(id, '', orderSource(target))
      break
    case 'pick-group':
      pickGroup(id, fromOrderControl(target))
      break
    case 'up-product':
    case 'down-product':
      moveRelative(id, action === 'up-product' ? -1 : 1, fromOrderControl(target))
      break
    case 'stars':
      library({ fav: true })
      break
    case 'pending':
      library({ pending: true })
      break
    case 'matrix':
      mode = 'matrix'
      render()
      break
    case 'matrix-cell':
      library({ p: id, s: target.dataset.s })
      break
    case 'scene':
      library({ s: id })
      break
    case 'star':
      star(id)
      break
    case 'pick-all': {
      const on = visible.every((k) => picked.has(k))
      for (const k of visible)
        if (on) picked.delete(k)
        else picked.add(k)
      pickBar()
      break
    }
    case 'unpick':
      picked.clear()
      lastPick = null
      pickBar()
      break
    case 'bulk':
      bulk()
      break
    case 'add-picked':
      addPicked()
      break
    case 'new-picked':
      editBoard(true, [...picked])
      break
    case 'save-compare':
      editBoard(
        true,
        c.items.map((n) => n.id),
      )
      if (c.groups) $('#editB [name=bn]').value = filter.s + '对比'
      break
    case 'group-compare':
      quickCompare()
      break
    case 'cycle-prev':
    case 'cycle-next':
      switchExample(+id, action === 'cycle-prev' ? -1 : 1)
      break
    case 'compare-picked':
      startCompare(true)
      break
    case 'fold':
      $('#layout').classList.toggle('fold')
      renderBar()
      if (mode === 'board') fitBoard()
      break
    case 'help':
      help()
      break
    case 'import':
      promptImport()
      break
    case 'dir':
      $('#dirFiles').click()
      break
    case 'files':
      $('#imgFiles').click()
      break
    case 'new':
      editBoard(true)
      break
    case 'board-menu':
      popup(
        target,
        act('edit-board', 'Pencil', '编辑问题和结论') +
          act('duplicate-board', 'Copy', '复制画布') +
          act('new', 'Plus', '新建画布') +
          (state.boards.length > 1 ? line + act('remove-board', 'Trash2', '移除画布', 'warn') : ''),
      )
      break
    case 'edit-board':
      editBoard()
      break
    case 'duplicate-board': {
      historyMark()
      const fresh = copy(b)
      fresh.id = uid()
      fresh.name = b.name + ' 副本'
      state.boards.unshift(fresh)
      toBoard(fresh.id)
      break
    }
    case 'remove-board':
      removeBoard()
      break
    case 'remove-board-ok':
      historyMark()
      state.boards = state.boards.filter((o) => o !== b)
      closeDlg()
      toBoard(state.boards[0].id)
      break
    case 'board':
      toBoard(id)
      break
    case 'canvas':
      if (mode !== 'board') {
        mode = 'board'
        render()
      }
      break
    case 'compare':
      if (mode === 'board') startCompare()
      break
    case 'add':
      library({}, true)
      break
    case 'back-compare':
      returnFromCompare()
      break
    case 'cminus':
      cmpZoom(1 / 1.28)
      break
    case 'cplus':
      cmpZoom(1.28)
      break
    case 'creset':
      c.trans = c.trans.map(() => ({ z: 1, x: 0, y: 0 }))
      compareTransform()
      break
    case 'lock':
      c.lock = !c.lock
      target.className = c.lock ? 'on' : 'outline'
      if (c.lock) linkPan(c.last)
      break
    case 'select':
    case 'hand':
      chooseTool(action)
      break
    case 'note':
      noteEditor()
      break
    case 'focus': {
      const items = selected().filter((n) => n.id)
      if (items.length === 1) editNode(items[0].key, true)
      else {
        chooseTool('focus')
        toast('点选一张截图，再拖出要放大的区域')
      }
      break
    }
    case 'tidy':
      tidy()
      break
    case 'minus':
      changeZoom(b.pan.z / 1.2)
      save()
      break
    case 'plus':
      changeZoom(b.pan.z * 1.2)
      save()
      break
    case 'actual':
      changeZoom(1)
      save()
      break
    case 'fit':
      fitBoard()
      break
    case 'undo':
      undo()
      break
    case 'redo':
      undo(true)
      break
    case 'remove-node':
      removeNode()
      break
    case 'edit-node':
    case 'inspect':
      editNode(id)
      break
    case 'color':
      historyMark()
      for (const n of selected()) n.c = (n.c + 1) % colors.length
      save()
      render()
      break
    case 'close':
      closeDlg()
      break
    case 'preview':
      preview(id)
      break
    case 'dplus':
      detailZoom(1.32)
      break
    case 'dminus':
      detailZoom(1 / 1.32)
      break
    case 'dfit':
      detailZoom(0)
      break
    case 'dactual':
      detailZoom(1 / (currentDetail.fit * currentDetail.z))
      break
    case 'draw':
      currentDetail.draw = !currentDetail.draw
      detailPaint()
      break
    case 'unfocus':
      currentDetail.draw = false
      currentDetail.focus = null
      detailPaint()
      break
    case 'toggle-detail':
      togglePick(id)
      target.innerHTML = icon('Check', 16) + (picked.has(id) ? '取消选中' : '选中截图')
      break
    case 'prev-image':
    case 'next-image': {
      const next = visible[visible.indexOf(currentDetail.id) + (action === 'prev-image' ? -1 : 1)]
      if (next) preview(next)
      break
    }
    case 'export':
      exportMenu(target)
      break
    case 'markdown':
      markdown()
      break
    case 'backup':
      backup().catch(() => toast('无法导出备份，请检查可用空间'))
      break
    case 'restore':
      $('#backupFile').click()
      break
    case 'restore-ok': {
      if (busy || !pendingRestore) break
      busy = true
      const accept = async () => {
        if (pendingRestore.list.length) await persist(pendingRestore.list)
        historyMark()
        state = pendingRestore.data
        pendingRestore = null
        closeDlg()
        toBoard()
        toast('已恢复工作区')
      }
      accept()
        .catch(() => {
          closeDlg()
          toast('恢复失败，原画布已保留')
        })
        .finally(() => {
          busy = false
        })
      break
    }
  }
}
document.addEventListener('click', (e) => {
  if (e.target === $('#layout') && innerWidth <= 815 && !$('#layout').classList.contains('fold')) {
    run('fold')
    return
  }
  const a = e.target.closest('[data-act]')
  if (
    innerWidth <= 815 &&
    a?.closest('#side') &&
    ['home', 'updates', 'library', 'board', 'matrix', 'stars', 'product', 'pending', 'search'].includes(
      a.dataset.act,
    )
  )
    $('#layout').classList.add('fold')
  if (a && !a.disabled) {
    run(a.dataset.act, a.dataset.id, a)
    return
  }
  if (!e.target.closest('#pop')) hideMenu()
  const tile = e.target.closest('.tile')
  if (tile) {
    if (e.detail === 2) {
      togglePick(tile.dataset.id)
      preview(tile.dataset.id)
    } else togglePick(tile.dataset.id, e.shiftKey)
  }
})
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#pop')) hideMenu()
})
document.addEventListener('pointermove', moveOnBoard)
document.addEventListener('pointerup', doneOnBoard)
document.addEventListener('pointercancel', doneOnBoard)
document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase(),
    cmd = e.metaKey || e.ctrlKey,
    typing = e.target.closest('input,textarea,select')
  if (e.isComposing) return
  if (modal.open) {
    if (busy && e.key === 'Escape') e.preventDefault()
    if (
      !typing &&
      currentDetail &&
      !currentDetail.n &&
      mode === 'library' &&
      ['ArrowLeft', 'ArrowRight'].includes(e.key)
    )
      run(e.key === 'ArrowLeft' ? 'prev-image' : 'next-image')
    return
  }
  if (key === 'k' && cmd) {
    e.preventDefault()
    run('search')
    return
  }
  if (typing) {
    if (key === 'escape') e.target.blur()
    return
  }
  if (key === 'escape') {
    if (!$('#pop').hidden) {
      hideMenu()
      return
    }
    if (innerWidth <= 815 && !$('#layout').classList.contains('fold')) {
      run('fold')
      return
    }
    if (mode === 'home') return
    if (mode === 'compare') returnFromCompare()
    else if (mode === 'library' && picked.size) {
      picked.clear()
      pickBar()
    } else if (mode === 'library' && (!records.size || filter.forCompare)) {
      mode = 'home'
      render()
    } else if (mode !== 'board' && mode !== 'updates') toBoard()
    else {
      chooseTool('select')
      selection.clear()
      syncSelection()
    }
    return
  }
  if (e.target.closest('.tile') && !e.target.closest('button') && [' ', 'enter'].includes(key)) {
    e.preventDefault()
    const id = e.target.closest('.tile').dataset.id
    if (key === 'enter') preview(id)
    else togglePick(id, e.shiftKey)
    return
  }
  if (mode !== 'board' || drag) return
  if (cmd && key === 'z') {
    e.preventDefault()
    undo(e.shiftKey)
    return
  }
  if (cmd && key === 'a') {
    e.preventDefault()
    selection = new Set(board().nodes.map((n) => n.key))
    syncSelection()
    return
  }
  if (cmd || e.altKey || e.repeat) return
  if (key === ' ') {
    e.preventDefault()
    space = true
    chooseTool(tool)
    return
  }
  const shortcut = {
    v: 'select',
    h: 'hand',
    n: 'note',
    f: 'focus',
    0: 'fit',
    1: 'actual',
    '+': 'plus',
    '=': 'plus',
    '-': 'minus',
    backspace: 'remove-node',
    delete: 'remove-node',
  }
  if (shortcut[key]) {
    e.preventDefault()
    run(shortcut[key])
  }
})
document.addEventListener('keyup', (e) => {
  if (e.key === ' ') {
    space = false
    chooseTool(tool)
  }
})
window.addEventListener('blur', () => {
  space = false
  chooseTool(tool)
})
window.onresize = () => {
  $('.filter-trigger[aria-expanded=true]')?.blur()
  clearTimeout(resizeID)
  resizeID = setTimeout(() => {
    hideMenu()
    if (currentDetail) detailPaint()
    if (mode === 'board') fitBoard()
  }, 120)
}
document.addEventListener('gesturestart', (e) => {
  if (mode === 'board' && !modal.open) {
    e.preventDefault()
    panning = board().pan.z
  }
})
document.addEventListener('gesturechange', (e) => {
  if (panning && mode === 'board' && !modal.open) {
    e.preventDefault()
    changeZoom(panning * e.scale)
  }
})
document.addEventListener('gestureend', () => {
  panning = false
  save()
})
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (!busy) closeDlg()
})
modal.addEventListener('click', (e) => {
  if (e.target === modal && !busy) {
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom) closeDlg()
  }
})
for (const inp of [$('#dirFiles'), $('#imgFiles')])
  inp.onchange = () => {
    const files = [...inp.files]
    inp.value = ''
    if (files.length) importFiles(files)
  }
$('#backupFile').onchange = (e) => {
  const f = e.target.files[0]
  if (f) restore(f).catch(() => toast('无法读取备份，原数据已保留'))
  e.target.value = ''
}
document.addEventListener('dragover', (e) => {
  e.preventDefault()
  if (!modal.open && e.dataTransfer.types.includes('Files')) $('#drop').hidden = false
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('#drop').hidden = true
})
document.addEventListener('drop', (e) => {
  e.preventDefault()
  $('#drop').hidden = true
  if (!modal.open) importFiles(e.dataTransfer.files, true)
})
async function init() {
  let first
  try {
    first = localStorage.getItem(STORE)
    state = first ? validated(JSON.parse(first)) : defaults()
  } catch {
    state = defaults()
    toast('未能读取上次的画布，建议使用普通浏览器窗口。', 5000)
  }
  try {
    await openDB()
  } catch {
    toast('浏览器禁用了本地图库，仍可浏览现有截图。', 5500)
  }

  if (innerWidth <= 815) $('#layout').classList.add('fold')
  render()
  save()
}
init()
