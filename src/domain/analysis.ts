import type { Finding, Item, Parameters, Result } from '../core/types'

const nonnegative = (value: string | number | undefined) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0
}
const edgeCode = (item: Item) => String(item.values.edge ?? '').trim()
const mm = (value: number) => `${value.toFixed(1)} 毫米`
const epsilon = 1e-8

export function evaluate(items: Item[], parameters: Parameters): Result {
  const thickness = nonnegative(parameters.thickness)
  const fit = nonnegative(parameters.fit)
  const bridge = nonnegative(parameters.bridge)
  const edges = items.filter(item => item.values.kind === '折边').map(item => ({
    item, code: edgeCode(item), length: nonnegative(item.values.length), center: nonnegative(item.values.position),
    required: nonnegative(item.values.radius) + thickness + fit, measured: nonnegative(item.values.clearance),
  }))
  const holes = items.filter(item => item.values.kind === '锁孔').map(item => {
    const left = nonnegative(item.values.position)
    return {item, code: edgeCode(item), left, right: left + nonnegative(item.values.length), issues: new Set<string>()}
  })

  const byEdge = new Map<string, typeof edges>()
  for (const edge of edges) {
    const peers = byEdge.get(edge.code) ?? []
    peers.push(edge)
    byEdge.set(edge.code, peers)
  }
  const edgeFindings: Finding[] = edges.map(edge => {
    const issues: string[] = []
    if (!edge.code || byEdge.get(edge.code)!.length !== 1) issues.push('边线代号为空或重复')
    if (edge.center > edge.length) issues.push('压线已超出边线')
    const deficit = edge.required - edge.measured
    if (deficit > epsilon) issues.push(`把翻口净空增加至少 ${mm(deficit)}`)
    return {id: edge.item.id, title: edge.item.name, value: issues.length ? '校核尺寸' : '折弯通过', detail: `实测 ${mm(edge.measured)}，需 ${mm(edge.required)}。${issues.join('，')}`, tone: issues.length ? 'warn' : 'good'}
  })
  const holesByEdge = new Map<string, typeof holes>()
  for (const hole of holes) {
    const peers = byEdge.get(hole.code)
    if (!hole.code || peers?.length !== 1) {
      hole.issues.add('关联折边缺失或有重名')
      continue
    }
    const [edge] = peers
    const edgeGap = Math.min(hole.left, edge.length - hole.right)
    if (edgeGap + epsilon < bridge) hole.issues.add(`距边界还缺 ${mm(bridge - edgeGap)}`)
    const hingeGap = Math.max(hole.left - edge.center, edge.center - hole.right, 0)
    if (hingeGap + epsilon < edge.required) hole.issues.add(`距压线还缺 ${mm(edge.required - hingeGap)}`)
    const matches = holesByEdge.get(hole.code) ?? []
    matches.push(hole)
    holesByEdge.set(hole.code, matches)
  }

  for (const peers of holesByEdge.values()) {
    peers.sort((a, b) => a.left - b.left)
    for (const [index, first] of peers.entries()) {
      for (const other of peers.slice(index + 1)) {
        const gap = other.left - first.right
        if (gap + epsilon >= bridge) break
        first.issues.add(`与${other.item.name}相隔 ${gap > 0 ? mm(gap) : '0.0 毫米（含交叠）'}`)
        other.issues.add(`与${first.item.name}的间距小于 ${mm(bridge)}`)
      }
    }
  }

  const holeFindings: Finding[] = holes.map(hole => ({
    id: hole.item.id, title: hole.item.name, detail: `${hole.code || '待关联边线'} · 孔区 ${hole.left.toFixed(1)}–${hole.right.toFixed(1)} 毫米。${[...hole.issues].join('；')}`,
    value: hole.issues.size ? '调整孔位' : '连料通过', tone: hole.issues.size ? 'warn' : 'good',
  }))
  const bendIssues = edgeFindings.filter(finding => finding.tone === 'warn').length
  const holeIssues = holeFindings.filter(finding => finding.tone === 'warn').length
  return {
    headline: items.length ? `${bendIssues} 条折边待改，${holeIssues} 处锁孔待调` : '请先登记折边和锁孔',
    summary: '从同一边起点量孔位。调整后重测压线位置和开孔距离，再制作首件样箱。',
    metrics: [
      {label: '折弯通过', value: `${edges.length - bendIssues} / ${edges.length}`, detail: '净空满足当前板厚'},
      {label: '连料通过', value: `${holes.length - holeIssues} / ${holes.length}`, detail: '折边与同边锁孔一并校核'},
      {label: '最小连料宽', value: mm(bridge), detail: '适用于孔到相邻孔及折边两端'},
    ],
    findings: [...edgeFindings, ...holeFindings],
    plot: {title: '折边现有净空与最低需求', unit: '毫米', variant: 'range', marks: edges.map(edge => ({label: edge.item.name, value: edge.measured, limit: edge.required}))},
  }
}
