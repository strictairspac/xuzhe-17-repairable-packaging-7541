import type { Field, ProcessSheet, Scenario } from '../core/types'

export const controls: Field[] = [
  {key: 'thickness', label: '回箱板厚', type: 'number', unit: '毫米', min: 1, max: 15, step: 0.1},
  {key: 'fit', label: '折弯余量', type: 'number', unit: '毫米', min: 0, max: 10, step: 0.1},
  {key: 'bridge', label: '最小连料宽', type: 'number', unit: '毫米', min: 1, max: 40, step: 0.1},
]

export const scenarios: Scenario[] = [
  {name: '日常回板', description: '复用 3 毫米板，保留 1.5 毫米折弯余量。', values: {thickness: 3, fit: 1.5, bridge: 5}},
  {name: '加厚回板', description: '改用 5 毫米板，并加宽孔与邻边的连料宽度。', values: {thickness: 5, fit: 2, bridge: 8}},
  {name: '薄板首件', description: '单片轻型折箱使用 2.4 毫米回板和较密的小卡扣。', values: {thickness: 2.4, fit: 1.3, bridge: 4}},
]

export const defaultProcess: ProcessSheet = {
  scenario: scenarios[0].name,
  values: { ...scenarios[0].values },
  updatedAt: '',
}

export const controlLabels: Record<string, string> = {
  thickness: '回箱板厚',
  fit: '折弯余量',
  bridge: '最小连料宽',
}
