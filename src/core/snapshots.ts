import { evaluate } from '../domain/analysis'
import { fingerprintFor, scopeEdgesOf } from './basis'
import type { Item, Parameters, Snapshot } from './types'

export function createSnapshot(items: Item[], values: Parameters, scenario: string): Snapshot {
  const parameters = { ...values }
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario,
    parameters,
    inputs: items.map(item => item.name + ' · ' + item.id),
    inputIds: items.map(item => item.id),
    scopeEdges: scopeEdgesOf(items),
    fingerprint: fingerprintFor(items, parameters),
    result: evaluate(items, parameters),
  }
}
