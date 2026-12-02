<script setup lang="ts">
import SectionHead from '../components/SectionHead.vue'
import RevisionBoard from '../components/RevisionBoard.vue'
</script>

<template>
  <main data-testid="revisions-page">
    <SectionHead
      title="返修改动复核"
      hint="返修时同一个浏览器的两个窗口会同时提交改动：改到不同折边的改动直接都留下；改到同一折边上的尺寸或锁孔时，工作台留住两份改动，重开也能接着复核，定下来再合并。"
    >
      <RouterLink class="app-link" to="/records">返回边线与锁孔</RouterLink>
    </SectionHead>

    <RevisionBoard />
  </main>
</template>
