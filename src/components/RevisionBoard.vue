<script setup lang="ts">
import { computed, ref } from 'vue'
import { rowTime } from '../core/workspace'
import { fields } from '../domain/records'
import { useWorkspace, workspace } from '../store'
import type { ConflictGroup, RevisionProposal } from '../core/types'

const app = useWorkspace()
const error = ref('')
const pendingGroups = computed(() => app.state.groups.filter(group => group.status === 'pending'))
const resolvedGroups = computed(() => app.state.groups.filter(group => group.status === 'resolved').slice(0, 6))
const canMerge = computed(() => app.state.role !== 'reader')

function proposalsOf(group: ConflictGroup): RevisionProposal[] {
  return group.proposalIds
    .map(id => app.state.proposals.find(proposal => proposal.id === id))
    .filter((proposal): proposal is RevisionProposal => Boolean(proposal))
    .sort((a, b) => (a.side < b.side ? -1 : 1))
}

function sideTitle(proposal: RevisionProposal) {
  return proposal.side === 'A' ? '改动一 · 窗口 A' : '改动二 · 窗口 B'
}

type DiffRow = { key: string; label: string; unit?: string; before: string | number; after: string | number; changed: boolean }

function diffRows(proposal: RevisionProposal): DiffRow[] {
  return fields.map(field => {
    const before = proposal.base ? (proposal.base.values[field.key] ?? '') : '（新增记录）'
    const after = proposal.draft.values[field.key] ?? ''
    return {
      key: field.key,
      label: field.label,
      unit: field.unit,
      before,
      after,
      changed: String(before) !== String(after),
    }
  })
}

function adopt(group: ConflictGroup, side: 'A' | 'B') {
  error.value = workspace.resolveGroup(group.id, side)
}
</script>

<template>
  <div class="revision-board">
    <p v-if="error" class="feedback" role="alert" data-testid="revision-error">{{ error }}</p>

    <section v-if="!pendingGroups.length" class="panel rework-empty" data-testid="rework-empty">
      <h2>当前没有待复核的两份改动</h2>
      <p>
        两个窗口修改不同折边时，改动会按折边分别并入记录、互不覆盖；
        当两个窗口修改同一折边的尺寸或锁孔时，两份改动会保留在这里，刷新或重开浏览器后仍可继续复核。
      </p>
      <div class="actions"><RouterLink class="app-link" to="/records">去录入边线与锁孔 →</RouterLink></div>
    </section>

    <article
      v-for="group in pendingGroups"
      :key="group.id"
      class="panel conflict-card"
      :data-testid="'conflict-group-' + group.scopeEdge"
    >
      <header class="conflict-head">
        <div>
          <h2>折边 {{ group.scopeEdge }} · 同一折边的两份改动</h2>
          <p>
            冲突于 {{ rowTime(group.createdAt) }} 留存 · 两个窗口对同一折边的尺寸或锁孔各提交了一份改动，
            刷新或重开浏览器仍可接着复核，选定后再合并。
          </p>
        </div>
        <StatusPill tone="warn" data-testid="'conflict-status-' + group.scopeEdge">待复核</StatusPill>
      </header>

      <div class="proposal-grid">
        <article
          v-for="proposal in proposalsOf(group)"
          :key="proposal.id"
          class="proposal-card"
          :class="'side-' + proposal.side.toLowerCase()"
          :data-testid="'proposal-' + proposal.side + '-' + group.scopeEdge"
        >
          <header class="proposal-head">
            <h3>{{ sideTitle(proposal) }}</h3>
            <StatusPill tone="neutral">{{ proposal.targetKind }} · {{ proposal.targetName }}</StatusPill>
          </header>
          <p class="proposal-meta">来源窗口 {{ proposal.windowId.slice(0, 8) }} · 提交于 {{ rowTime(proposal.at) }}</p>
          <dl class="diff-table">
            <div
              v-for="row in diffRows(proposal)"
              :key="row.key"
              class="diff-row"
              :class="{ changed: row.changed }"
              :data-testid="'diff-' + row.key + '-' + proposal.side + '-' + group.scopeEdge"
            >
              <dt>{{ row.label }}<small v-if="row.unit">（{{ row.unit }}）</small></dt>
              <dd>
                <span class="diff-before" :class="{ 'is-changed': row.changed }">{{ row.before === '' ? '—' : row.before }}</span>
                <span class="diff-arrow" aria-hidden="true">→</span>
                <strong class="diff-after">{{ row.after === '' ? '—' : row.after }}</strong>
              </dd>
            </div>
          </dl>
          <p v-if="proposal.draft.note" class="proposal-note">备注：{{ proposal.draft.note }}</p>
          <div class="actions">
            <AppButton
              primary
              :data-testid="'adopt-' + proposal.side + '-' + group.scopeEdge"
              :disabled="!canMerge"
              @click="adopt(group, proposal.side)"
            >采纳{{ proposal.side === 'A' ? '改动一' : '改动二' }}并合并</AppButton>
          </div>
        </article>
      </div>

      <p v-if="!canMerge" class="feedback">访客身份仅可查看；切换到录入员或复核员后即可定下来合并。</p>
      <p class="merge-hint">
        复核选定其中一份后，该版本的折边尺寸或锁孔位置并入正式记录，另一份留档未采纳；
        合并会改变校核依据，涉及该折边的旧校核需重新演算后才能签发。
      </p>
    </article>

    <section v-if="resolvedGroups.length" class="panel resolved-panel" data-testid="resolved-history">
      <h2>已合并的复核记录</h2>
      <ul class="resolved-list">
        <li v-for="group in resolvedGroups" :key="group.id" data-testid="resolved-group">
          折边 {{ group.scopeEdge }} · 已采纳{{ group.resolution === 'A' ? '改动一' : '改动二' }}并合并
          · {{ rowTime(group.resolvedAt ?? group.updatedAt) }}
        </li>
      </ul>
    </section>
  </div>
</template>
