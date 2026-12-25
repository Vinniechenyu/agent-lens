// Optional, public product histories. See README for the format.
// Do not put credentials or private workspace data in this file.
const PROFILES = {}
const PRODUCT_NAMES = Object.keys(PROFILES)
for (const name of PRODUCT_NAMES) {
  const profile = PROFILES[name]
  if (
    !profile.company ||
    !profile.trend ||
    !profile.updatedAt ||
    !Array.isArray(profile.history) ||
    !profile.history.length
  )
    throw Error('产品资料不完整 · ' + name)
  for (const link of [profile.ownerUrl, ...profile.history.map((row) => row[3])].filter(Boolean)) {
    const parsed = new URL(link)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
      throw Error('请使用公开的 HTTPS 来源')
  }
}
function defaults() {
  const b = makeBoard('我的画布')
  return { v: 1, boards: [b], active: b.id, edits: {}, stars: [] }
}
