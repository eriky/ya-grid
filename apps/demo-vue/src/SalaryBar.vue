<script setup lang="ts">
import { computed } from 'vue';
import { formatSalary } from './demo-data';

const props = defineProps<{
  value: number;
}>();

const pct = computed(() =>
  Math.min(100, Math.max(8, Math.round((Number(props.value ?? 0) / 250000) * 100))),
);
const formatted = computed(() => formatSalary(props.value));
</script>

<template>
  <div class="salary-wrap">
    <span class="salary-label">{{ formatted }}</span>
    <span class="salary-track">
      <span class="salary-fill" :style="{ width: `${pct}%` }" />
    </span>
  </div>
</template>

<style scoped>
.salary-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
}
.salary-label {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
}
.salary-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.3);
  overflow: hidden;
}
.salary-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: #2563eb;
}
</style>
