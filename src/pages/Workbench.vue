<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { evaluateRunGate } from '../core/basis'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'
import RevisionBoard from '../components/RevisionBoard.vue'
import type { Parameters } from '../core/types'

const app = useWorkspace()
const initialProcess = app.state.process
const scenarioIndex = ref(Math.max(0, scenarios.findIndex(scenario => scenario.name === initialProcess?.scenario)))
const values = ref<Parameters>({ ...(initialProcess?.values ?? scenarios[0].values) })
const excluded = ref<string[]>([])
const error = ref('')
const run = computed(() => app.state.runs[0])
const latestGate = computed(() => (run.value ? evaluateRunGate(run.value, app.state) : undefined))
const pendingCount = computed(() => app.state.groups.filter(group => group.status === 'pending').length)

function persistProcess() {
  workspace.saveProcess(scenarios[scenarioIndex.value].name, values.value)
}
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
  persistProcess()
}
function onControlChange(key: string, value: string | number) {
  values.value[key] = value
  persistProcess()
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，生成可以复核的结果。">
      <RouterLink v-if="pendingCount" class="app-link" to="/rework" data-testid="workbench-rework-link">
        返修改动复核：{{ pendingCount }} 组待处理 →
      </RouterLink>
    </SectionHead>
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="onControlChange(field.key, $event)" />
        </div>
        <fieldset class="checklist"><legend>输入记录</legend>
          <label v-for="item in app.state.items" :key="item.id"><input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />{{ item.name }}</label>
        </fieldset>
        <div class="actions"><AppButton primary type="submit" :disabled="app.state.role === 'reader'" data-testid="run-button">{{ meta.action }}</AppButton>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <div v-if="run && latestGate?.blocked" class="gate-note" data-testid="workbench-gate" role="alert">
          <strong>当前最新校核不能直接签发：</strong>{{ latestGate.reasons.join('；') }}。
          请调整尺寸或板厚后重新点击「{{ meta.action }}」；涉及待定折边时先到
          <RouterLink class="app-link" to="/rework">返修改动复核</RouterLink>合并。
        </div>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
    <section v-if="pendingCount" class="workbench-rework">
      <div class="rework-section-head">
        <h2>返修工作台 · 同一折边的两份改动</h2>
        <RouterLink class="app-link" to="/rework">打开完整复核页 →</RouterLink>
      </div>
      <RevisionBoard />
    </section>
  </main>
</template>
