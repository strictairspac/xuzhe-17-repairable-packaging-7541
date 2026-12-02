import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {key: 'kind', label: '标记类型', type: 'select', options: ['折边', '锁孔']},
  {key: 'edge', label: '关联边线代号', type: 'text'},
  {key: 'position', label: '压线或孔的起点', type: 'number', unit: '毫米', min: 0, max: 800, step: 0.1},
  {key: 'length', label: '折边总长或锁孔宽', type: 'number', unit: '毫米', min: 0.5, max: 800, step: 0.1},
  {key: 'radius', label: '折弯内半径（锁孔填 0）', type: 'number', unit: '毫米', min: 0, max: 30, step: 0.1},
  {key: 'clearance', label: '折边实际净空（锁孔填 0）', type: 'number', unit: '毫米', min: 0, max: 50, step: 0.1},
]

export const seedRecords: Item[] = [
  {id: 'EDGE1', name: '底板长侧', group: '折弯线', values: {kind: '折边', edge: 'E1', position: 65, length: 420, radius: 2.5, clearance: 8.5}, note: '从有色贴签向内量 65 毫米压线。'},
  {id: 'EDGE2', name: '背板短侧', group: '折弯线', values: {kind: '折边', edge: 'E2', position: 52, length: 300, radius: 2, clearance: 9.5}, note: '背板靠铰边留装配公差。'},
  {id: 'EDGE3', name: '翻盖内沿', group: '折弯线', values: {kind: '折边', edge: 'E3', position: 78, length: 420, radius: 3, clearance: 7.7}, note: '内翻一层后贴护条。'},
  {id: 'HOLE1', name: '侧板织带口', group: '连接锁孔', values: {kind: '锁孔', edge: 'E1', position: 74, length: 14, radius: 0, clearance: 0}, note: '14 毫米织带孔，靠近底板压线。'},
  {id: 'HOLE2', name: '侧板护角口', group: '连接锁孔', values: {kind: '锁孔', edge: 'E1', position: 94, length: 7, radius: 0, clearance: 0}, note: '与织带孔间隔 6 毫米。'},
  {id: 'HOLE3', name: '背板弹片口', group: '连接锁孔', values: {kind: '锁孔', edge: 'E2', position: 266, length: 10, radius: 0, clearance: 0}, note: '检查靠末边的收口。'},
  {id: 'HOLE4', name: '翻盖小卡口', group: '连接锁孔', values: {kind: '锁孔', edge: 'E3', position: 103, length: 11, radius: 0, clearance: 0}, note: '留给初次装配用滑卡扣。'},
  {id: 'HOLE5', name: '翻盖止片口', group: '连接锁孔', values: {kind: '锁孔', edge: 'E3', position: 398, length: 13, radius: 0, clearance: 0}, note: '离边末端 9 毫米，需核对换板余量。'},
]
