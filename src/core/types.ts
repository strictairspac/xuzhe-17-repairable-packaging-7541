export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'

/** 当前换板工艺单（演算方案与板厚/余量参数），随页面状态持久化。 */
export type ProcessSheet = { scenario: string; values: Parameters; updatedAt: string }

export type ConflictSide = 'A' | 'B'
export type ProposalStatus = 'pending' | 'adopted' | 'discarded'
export type GroupStatus = 'pending' | 'resolved'

/** 同一折边并发提交中的一份改动（窗口一侧的完整记录版本）。 */
export type RevisionProposal = {
  id: string
  groupId: string
  side: ConflictSide
  /** 冲突归并的折边代号（折边自身或锁孔关联的 edge）。 */
  scopeEdge: string
  targetId: string
  targetName: string
  targetKind: string
  /** 提交该改动的浏览器窗口（同一文档内稳定）。 */
  windowId: string
  at: string
  /** 提交前的正式记录版本；新增记录为 null。 */
  base: Item | null
  /** 该窗口提交的改动版本。 */
  draft: Item
  status: ProposalStatus
  resolvedAt?: string
}

/** 同一折边上两份改动组成的复核组。 */
export type ConflictGroup = {
  id: string
  scopeEdge: string
  createdAt: string
  updatedAt: string
  status: GroupStatus
  proposalIds: string[]
  resolution?: ConflictSide
  resolvedAt?: string
  resolvedBy?: Role
}

/** 已直接并入正式记录的提交留痕；同边第二次提交时用来回溯第一份改动。 */
export type ChangeEntry = {
  id: string
  scopeEdge: string
  targetId: string
  windowId: string
  at: string
  before: Item | null
  after: Item
  pairedGroupId?: string
}

export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  /** 本次演算实际引用的记录 id（校核依赖范围）。 */
  inputIds: string[]
  /** 本次演算覆盖的折边代号集合。 */
  scopeEdges: string[]
  /** 输入尺寸与参数的稳定指纹，用于判断旧校核是否失效。 */
  fingerprint: string
  result: Result
}
export type Handoff = { runId: string; at: string; note: string }
export type State = {
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  process: ProcessSheet
  groups: ConflictGroup[]
  proposals: RevisionProposal[]
  changes: ChangeEntry[]
}
