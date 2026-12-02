import { fields } from '../domain/records'
import { controlLabels } from '../domain/controls'
import type { Item, Parameters, Snapshot, State } from './types'

/** 一条记录归属的折边代号：折边取自身 edge，锁孔取关联 edge。 */
export function scopeEdgeOf(item: Item): string {
  return String(item.values.edge ?? '').trim()
}

/** 稳定的规范化 JSON（对象键排序），保证同样的输入得到同样的指纹。 */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null)
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  const record = value as Record<string, unknown>
  return '{' + Object.keys(record).sort().map(key => JSON.stringify(key) + ':' + canonical(record[key])).join(',') + '}'
}

/** FNV-1a 32 位哈希，输出 8 位十六进制。 */
export function hashFingerprint(input: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** 只取校核算法实际使用的字段，避免名称/备注等无关内容影响失效判断。 */
function basisItem(item: Item) {
  const values: Record<string, string | number> = {}
  for (const field of fields) values[field.key] = item.values[field.key] ?? ''
  return { id: item.id, values }
}

export function fingerprintFor(items: Item[], parameters: Parameters): string {
  const sorted = [...items].sort((a, b) => a.id.localeCompare(b.id))
  return hashFingerprint(canonical({ parameters, items: sorted.map(basisItem) }))
}

export function scopeEdgesOf(items: Item[]): string[] {
  return [...new Set(items.map(scopeEdgeOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function sameRecord(a: Item, b: Item): boolean {
  return canonical({ name: a.name, group: a.group, note: a.note, values: a.values })
    === canonical({ name: b.name, group: b.group, note: b.note, values: b.values })
}

export type RunGate = {
  /** 校核依据（范围内尺寸 + 当前工艺参数）是否仍与演算快照一致。 */
  fresh: boolean
  /** 尺寸或板厚等依据发生变化，旧校核失效。 */
  stale: boolean
  staleReasons: string[]
  /** 演算范围内仍有待复核冲突的折边。 */
  pendingEdges: string[]
  /** 是否禁止签发。 */
  blocked: boolean
  reasons: string[]
}

/**
 * 计算一份演算记录当前能否签发：
 * - 引用的尺寸或工艺参数变了 → 旧校核失效，必须重算；
 * - 覆盖的折边上存在未合并的两份改动 → 开孔单先等复核；
 * - 只改动演算范围之外的无关折边时，指纹不变，原校核继续可用。
 */
export function evaluateRunGate(run: Snapshot, state: Pick<State, 'items' | 'groups' | 'process'>): RunGate {
  const staleReasons: string[] = []
  const inputIds = run.inputIds && run.inputIds.length
    ? run.inputIds
    : run.inputs.map(label => label.split(' · ').pop() ?? '')
  const usedItems = inputIds
    .map(id => state.items.find(item => item.id === id))
    .filter((item): item is Item => Boolean(item))

  if (usedItems.length !== inputIds.length) {
    staleReasons.push('校核引用的记录已删除，原结论不再完整')
  } else if (run.fingerprint && fingerprintFor(usedItems, run.parameters) !== run.fingerprint) {
    staleReasons.push('校核用到的尺寸已变更')
  }

  if (state.process?.values) {
    const changedLabels = Object.keys(controlLabels).filter(key =>
      Number(state.process.values[key]) !== Number(run.parameters[key]),
    ).map(key => controlLabels[key])
    if (changedLabels.length) {
      staleReasons.push('校核使用的' + changedLabels.join('、') + '已改变')
    }
  }

  const scopeEdges = run.scopeEdges && run.scopeEdges.length
    ? run.scopeEdges
    : scopeEdgesOf(usedItems)
  const pendingEdges = scopeEdges.filter(code =>
    state.groups.some(group => group.status === 'pending' && group.scopeEdge === code),
  )
  const pendingReasons = pendingEdges.map(code =>
    `涉及待定折边 ${code}，两份改动尚待复核合并`,
  )

  const reasons = [...staleReasons, ...pendingReasons]
  return {
    fresh: staleReasons.length === 0,
    stale: staleReasons.length > 0,
    staleReasons,
    pendingEdges,
    blocked: reasons.length > 0,
    reasons,
  }
}

/** 当前所有待复核冲突涉及的折边代号。 */
export function pendingEdgeCodes(groups: State['groups']): string[] {
  return [...new Set(groups.filter(group => group.status === 'pending').map(group => group.scopeEdge))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
}
