let showAllBoards = false
function homeAction(action, label, art) {
  return `<button class="home-action" data-act="${action}">
  <span class="home-art" aria-hidden="true">${art}</span>
  <span class="home-caption row"><strong class="truncate grow">${label}</strong>${icon('ArrowUpRight', 16)}</span>
 </button>`
}
function boardCard(b) {
  const shots = b.nodes.filter((n) => n.id && img(n.id))
  const preview = shots
    .slice(0, 3)
    .map(
      (n) =>
        `<span class="board-sample"><img alt="" src="${esc(img(n.id).thumb)}" loading="lazy"><i style="${styleOf(n.c)}"></i></span>`,
    )
    .join('')
  const blurb = b.q || b.nodes.find((n) => !n.id)?.body || b.result
  return `<button class="board-card" data-act="board" data-id="${esc(b.id)}">
   <span class="mini-board">${preview || '<span class="board-note">' + esc(blurb || '空白画布') + '</span>'}</span>
   <span class="home-caption row"><strong class="truncate grow">${esc(b.name)}</strong>${shots.length ? '<small>' + shots.length + ' 张截图</small>' : ''}</span>
  </button>`
}
function showHome() {
  const hasImages = records.size > 1
  const actions = [
    homeAction(
      'import',
      '导入截图',
      `<span class="mini-sheet">${icon('Image', 23)}</span><span class="mini-sheet">${icon('Image', 23)}</span><i>${icon('ArrowUp', 15)}</i>`,
    ),
    homeAction(
      'new',
      '新建画布',
      `<span class="mini-canvas">${icon('Plus', 20)}</span>${icon('MousePointer2', 21)}`,
    ),
    hasImages
      ? homeAction(
          'home-compare',
          '并排对比',
          `<span class="mini-panel"></span><span class="mini-panel"></span><i>${icon('ArrowLeftRight', 15)}</i>`,
        )
      : homeAction(
          'restore',
          '恢复备份',
          `<span class="mini-sheet">${icon('Archive', 24)}</span><i>${icon('RotateCcw', 14)}</i>`,
        ),
  ].join('')
  const boards = [board(), ...state.boards.filter((b) => b.id !== state.active)].filter(
    (b) => state.boards.length > 1 || b.name !== '我的画布' || b.nodes.length || b.result || b.q,
  )
  const heading = (title, control = '') =>
    `<div class="row home-heading"><h3 class="grow">${title}</h3>${control}</div>`
  const more =
    boards.length > 3
      ? act('home-boards', showAllBoards ? 'ChevronUp' : 'ChevronDown', showAllBoards ? '收起' : '全部画布')
      : ''
  const continueWork = boards.length
    ? `<section>
  ${heading('继续分析', more)}
  <div class="home-grid boards">${(showAllBoards ? boards : boards.slice(0, 3)).map(boardCard).join('')}</div>
 </section>`
    : ''
  const news = recentProducts()
    .sort((a, b) => b.when.localeCompare(a.when))
    .slice(0, 6)
  $('#view').innerHTML = `<div class="home-view scroll">
  <div class="home-grid shortcuts">${actions}</div>
  ${continueWork}
  ${
    news.length
      ? `<section>${heading('产品动态', act('home-updates', 'ChevronRight', '查看全部'))}
   <div class="update-grid">${news.map((v) => updateItem(v, 'grid')).join('')}</div>
  </section>`
      : ''
  }
 </div>`
}
