<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Role } from './core/types'
import { meta, roles, routes } from './core/workspace'
import { useWorkspace, workspace } from './store'

const app = useWorkspace()
const error = ref('')
const pendingCount = computed(() => app.state.groups.filter(group => group.status === 'pending').length)
function updateRole(event: Event) {
  error.value = workspace.role((event.target as HTMLSelectElement).value as Role)
}
</script>

<template>
  <div class="shell">
    <header class="masthead">
      <RouterLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">{{ meta.brand.slice(0, 1) }}</span>{{ meta.brand }}</RouterLink>
      <nav aria-label="业务模块">
        <RouterLink v-for="(path, index) in routes" :key="path" :to="path">{{ meta.modules[index] }}</RouterLink>
        <RouterLink to="/rework" data-testid="nav-rework">
          返修复核
          <span v-if="pendingCount" class="nav-badge" data-testid="rework-nav-count" :aria-label="`${pendingCount} 组改动待复核`">{{ pendingCount }}</span>
        </RouterLink>
      </nav>
      <label class="switch-role">演示身份<select data-testid="role-select" :value="app.state.role" @change="updateRole">
        <option v-for="item in roles" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select></label>
    </header>
    <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    <RouterView />
  </div>
</template>
