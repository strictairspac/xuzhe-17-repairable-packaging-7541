import { fields, seedRecords } from '../domain/records'
import { controls, defaultProcess } from '../domain/controls'
import { readState, writeState, storageKey } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import { evaluateRunGate, sameRecord, scopeEdgeOf } from './basis'
import type {
  ChangeEntry, ConflictGroup, ConflictSide, Item, Parameters, ProcessSheet,
  RevisionProposal, Role, State,
} from './types'

/** 每个浏览器窗口（文档）一个稳定标识，用于区分并发来自同一窗口还是另一窗口。 */
function freshSeed(): State {
  return {
    items: structuredClone(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    process: { ...defaultProcess, values: { ...defaultProcess.values } },
    groups: [],
    proposals: [],
    changes: [],
  }
}

function upsertItem(items: Item[], item: Item): Item[] {
  const index = items.findIndex(existing => existing.id === item.id)
  const copy = structuredClone(item)
  if (index >= 0) return items.map((existing, current) => current === index ? copy : existing)
  return [...items, copy]
}

export function createWorkspace() {
  // 每次创建对应一个浏览器窗口/文档；同一窗口内的多次提交共享该标识。
  const thisWindowId = crypto.randomUUID()
  let current: State = readState() ?? freshSeed()
  const observers = new Set<() => void>()

  function emit() {
    for (const refresh of observers) refresh()
  }

  /**
   * 所有写入都以 localStorage 中的最新状态为基准做读-改-写，
   * 避免两个窗口各自持有旧快照时互相覆盖（丢失更新）。
   */
  function mutate(mutator: (state: State) => State): string {
    const base = readState() ?? current
    const next = mutator(base)
    const error = writeState(next)
    if (!error) {
      current = next
      emit()
    }
    return error
  }

  // 另一个窗口写入同一站点存储时，同步本窗口内存状态并刷新界面。
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
      if (event.key !== storageKey && event.key !== null) return
      const latest = readState()
      if (latest) {
        current = latest
        emit()
      }
    })
  }

  return {
    state: () => current,
    windowId: () => thisWindowId,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) {
      return mutate(state => ({ ...state, role }))
    },
    /** 持久化当前换板工艺单（方案与板厚/余量参数），参数变化会使旧校核失效。 */
    saveProcess(scenario: string, values: Parameters) {
      if (current.role === 'reader') return '访客仅可查看演算方案。'
      const process: ProcessSheet = { scenario, values: { ...values }, updatedAt: new Date().toISOString() }
      return mutate(state => ({ ...state, process }))
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item: Item = {
        id: source.id,
        name: source.name.trim(),
        group: source.group.trim(),
        values: { ...source.values },
        note: source.note ?? '',
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error

      const scope = scopeEdgeOf(item) || `record:${item.id || 'new'}`
      const windowId = thisWindowId

      return mutate(state => {
        const targetId = item.id || crypto.randomUUID()
        const draft: Item = { ...item, id: targetId }
        const existing = state.items.find(record => record.id === targetId) ?? null
        const before = existing ? structuredClone(existing) : null

        // 同一折边上已有另一窗口尚未归组的直接提交 → 形成两份改动的复核组。
        const prior = state.changes
          .filter(entry => entry.scopeEdge === scope && !entry.pairedGroupId && entry.windowId !== windowId)
          .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))[0]

        if (prior) {
          const at = new Date().toISOString()
          const groupId = crypto.randomUUID()
          const proposalA: RevisionProposal = {
            id: crypto.randomUUID(),
            groupId,
            side: 'A',
            scopeEdge: scope,
            targetId: prior.targetId,
            targetName: prior.after.name,
            targetKind: String(prior.after.values.kind ?? ''),
            windowId: prior.windowId,
            at: prior.at,
            base: prior.before ? structuredClone(prior.before) : null,
            draft: structuredClone(prior.after),
            status: 'pending',
          }
          const proposalB: RevisionProposal = {
            id: crypto.randomUUID(),
            groupId,
            side: 'B',
            scopeEdge: scope,
            targetId,
            targetName: draft.name,
            targetKind: String(draft.values.kind ?? ''),
            windowId,
            at,
            base: before ? structuredClone(before) : null,
            draft: structuredClone(draft),
            status: 'pending',
          }
          const group: ConflictGroup = {
            id: groupId,
            scopeEdge: scope,
            createdAt: prior.at,
            updatedAt: at,
            status: 'pending',
            proposalIds: [proposalA.id, proposalB.id],
          }

          // 把本轮争用中已直接并入的其他窗口提交全部回滚到争用前的正式版本，
          // 使待定期间正式记录保持稳定；两份改动只保存在复核组里，定下来再合并。
          let items = state.items
          const contenders = state.changes
            .filter(entry => entry.scopeEdge === scope && !entry.pairedGroupId)
            .sort((a, b) => (a.at < b.at ? 1 : -1))
          for (const entry of contenders) {
            const currentRecord = items.find(record => record.id === entry.targetId)
            if (!currentRecord || !sameRecord(currentRecord, entry.after)) continue
            if (entry.before) {
              items = items.map(record => record.id === entry.targetId ? structuredClone(entry.before as Item) : record)
            } else {
              items = items.filter(record => record.id !== entry.targetId)
            }
          }

          const changes = state.changes.map(entry =>
            entry.scopeEdge === scope && !entry.pairedGroupId ? { ...entry, pairedGroupId: groupId } : entry,
          )
          return {
            ...state,
            items,
            groups: [group, ...state.groups],
            proposals: [proposalB, proposalA, ...state.proposals],
            changes,
          }
        }

        // 不同折边（或本窗口的常规编辑）：直接并入正式记录，两边改动都留下。
        const items = existing
          ? state.items.map(record => (record.id === targetId ? draft : record))
          : [...state.items, draft]
        const entry: ChangeEntry = {
          id: crypto.randomUUID(),
          scopeEdge: scope,
          targetId,
          windowId,
          at: new Date().toISOString(),
          before,
          after: structuredClone(draft),
        }
        return { ...state, items, changes: [entry, ...state.changes].slice(0, 300) }
      })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return mutate(state => ({ ...state, items: state.items.filter(item => item.id !== id) }))
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const base = readState() ?? current
      const items = base.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = createSnapshot(items, parameters, scenario)
        return mutate(state => ({
          ...state,
          runs: [run, ...state.runs],
          process: { scenario, values: { ...parameters }, updatedAt: run.at },
        }))
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const base = readState() ?? current
      const run = base.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (base.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const gate = evaluateRunGate(run, base)
      if (gate.blocked) {
        return '暂不能签发：' + gate.reasons.join('；') + '。请完成复核或重新演算后再签发。'
      }
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...base.handoffs]
      return mutate(state => ({ ...state, handoffs }))
    },
    /** 复核员/录入员对同一折边的两份改动定下来：采纳其中一份并合并进正式记录。 */
    resolveGroup(groupId: string, choice: ConflictSide) {
      if (current.role === 'reader') return '访客仅可查看，不能合并改动。'
      return mutate(state => {
        const group = state.groups.find(row => row.id === groupId)
        if (!group || group.status !== 'pending') return state
        const chosen = state.proposals.find(proposal => proposal.groupId === groupId && proposal.side === choice)
        const other = state.proposals.find(proposal => proposal.groupId === groupId && proposal.side !== choice)
        if (!chosen || !other) return state
        const at = new Date().toISOString()
        // 待定期间正式记录已回滚到共同基准，直接把选定版本合并进去即可。
        const items = upsertItem(state.items, chosen.draft)
        const proposals = state.proposals.map(proposal =>
          proposal.groupId === groupId
            ? { ...proposal, status: proposal.side === choice ? 'adopted' as const : 'discarded' as const, resolvedAt: at }
            : proposal,
        )
        const groups = state.groups.map(row =>
          row.id === groupId
            ? { ...row, status: 'resolved' as const, resolution: choice, resolvedAt: at, resolvedBy: state.role }
            : row,
        )
        return { ...state, items, proposals, groups }
      })
    },
  }
}

export const workspace = createWorkspace()
