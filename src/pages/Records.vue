<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { emptyRecord } from '../core/validation'
import { pendingEdgeCodes } from '../core/basis'
import type { Item } from '../core/types'
import { fields } from '../domain/records'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'
import RevisionBoard from '../components/RevisionBoard.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const edited = ref<Item>()
const editable = computed(() => app.state.role === 'operator')
const visible = computed(() => matchingRecords(app.state.items, query.value, group.value))
const pendingGroups = computed(() => app.state.groups.filter(item => item.status === 'pending'))
const pendingEdges = computed(() => pendingEdgeCodes(app.state.groups))
const pendingProposalCount = computed(() =>
  app.state.proposals.filter(proposal => proposal.status === 'pending').length,
)
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="筛选本批资料。演算可直接引用这里的记录。">
      <AppButton v-if="editable" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>

    <section v-if="pendingGroups.length" class="panel rework-banner" data-testid="rework-banner">
      <StatusPill tone="warn">返修冲突</StatusPill>
      <div class="rework-banner-copy">
        <strong data-testid="rework-banner-title">
          折边 {{ pendingEdges.join('、') }} 上有 {{ pendingGroups.length }} 组、{{ pendingProposalCount }} 份改动待复核
        </strong>
        <p>不同折边的并发改动已分别保留；同一折边的尺寸或锁孔改动各留一份，重开也能接着复核，定下来再合并。</p>
      </div>
      <RouterLink class="app-link" to="/rework" data-testid="rework-board-link">前往返修复核 →</RouterLink>
    </section>

    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 条</small>
      </div>
      <RecordTable :items="visible" :fields="fields" :editable="editable" :pending-edges="pendingEdges" @edit="edited = $event" />
    </section>

    <div v-if="pendingGroups.length" class="workbench-rework" data-testid="records-rework-board">
      <RevisionBoard />
    </div>

    <RecordEditor v-if="edited && editable" :source="edited" :on-save="workspace.save" :on-remove="workspace.remove" @close="edited = undefined" />
  </main>
</template>
