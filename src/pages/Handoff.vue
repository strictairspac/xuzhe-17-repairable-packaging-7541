<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { evaluateRunGate } from '../core/basis'
import { useWorkspace, workspace } from '../store'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'
import type { Snapshot } from '../core/types'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const gate = computed(() => (run.value ? evaluateRunGate(run.value, app.state) : undefined))
function gateOf(row: Snapshot) {
  return evaluateRunGate(row, app.state)
}
function isSigned(row: Snapshot) {
  return app.state.handoffs.some(item => item.runId === row.id)
}
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function sign() {
  if (run.value) error.value = workspace.sign(run.value.id, note.value)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查输入快照和演算结论，签发并导出交接凭证。校核依据变更后需重算，涉及待定折边的开孔单先完成复核。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" :data-testid="'run-choice-' + row.id.slice(0, 8)" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong>
            <small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入
              <span v-if="!isSigned(row) && gateOf(row).blocked" class="run-gate-flag" :data-testid="'run-flag-' + row.id.slice(0, 8)">
                · {{ gateOf(row).pendingEdges.length ? '待定折边待复核' : '旧校核已失效' }}
              </span>
            </small>
          </button>
        </div></section>
        <section class="panel" data-testid="handoff-panel">
          <div class="actions">
            <h2>交接凭证</h2>
            <StatusPill
              :tone="signed ? 'good' : gate?.blocked ? 'warn' : 'neutral'"
              data-testid="handoff-status"
            >{{ signed ? '已签发' : gate?.blocked ? '校核待处理' : '待签发' }}</StatusPill>
          </div>
          <p class="scope-line" data-testid="run-scope">
            开孔单范围：{{ run.scopeEdges && run.scopeEdges.length ? '折边 ' + run.scopeEdges.join('、') : '全部折边' }}
            · 引用 {{ run.inputIds?.length ?? run.inputs.length }} 条记录 · 板厚 {{ run.parameters.thickness }} 毫米
          </p>
          <p v-if="signed" class="signed-note" data-testid="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }} · 按签发时的原尺寸交接</small></p>
          <template v-else>
            <div v-if="gate?.staleReasons.length" class="gate-note" data-testid="run-stale" role="alert">
              <strong>旧校核失效，重算后才能签发。</strong>{{ gate.staleReasons.join('；') }}。
              请回到<RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }}</RouterLink>重新演算。
            </div>
            <div v-if="gate?.pendingEdges.length" class="gate-note pending" data-testid="run-pending" role="alert">
              <strong>涉及待定折边 {{ gate.pendingEdges.join('、') }} 的开孔单先等复核。</strong>
              同一折边的两份改动需在<RouterLink class="app-link" to="/rework">返修改动复核</RouterLink>定下来并合并。
            </div>
            <label class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
            <p v-if="app.state.role !== 'reviewer'" class="role-hint">请切换到复核员签发。</p>
            <p v-else-if="gate?.blocked" class="role-hint">校核尚未满足签发条件：请重新演算，或先完成待定折边的复核合并。</p>
          </template>
          <div class="actions action-row">
            <AppButton
              v-if="!signed"
              primary
              data-testid="sign-button"
              :disabled="app.state.role !== 'reviewer' || !!gate?.blocked"
              @click="sign"
            >{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" data-testid="export-button" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert" data-testid="sign-error">{{ error }}</p>
        </section>
      </div>
      <ResultPanel :result="run.result" />
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
