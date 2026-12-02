import { meta } from './workspace'
import { defaultProcess } from '../domain/controls'
import type { State } from './types'

export const storageKey = meta.slug + ':workspace:v1'

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    return {
      items: data.items as State['items'],
      runs: data.runs as State['runs'],
      handoffs: data.handoffs as State['handoffs'],
      role: data.role as State['role'],
      process: data.process && typeof data.process === 'object' && data.process.values
        ? data.process as State['process']
        : { ...defaultProcess, values: { ...defaultProcess.values } },
      groups: Array.isArray(data.groups) ? data.groups as State['groups'] : [],
      proposals: Array.isArray(data.proposals) ? data.proposals as State['proposals'] : [],
      changes: Array.isArray(data.changes) ? data.changes as State['changes'] : [],
    }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
