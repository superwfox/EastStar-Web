<script setup>
import { ref, useId } from 'vue'
import Icon from './Icon.vue'
defineProps({ title: String })
const id = useId()
const dialog = ref(null)
defineExpose({ open: () => dialog.value.showModal(), close: () => dialog.value.close() })
</script>

<template>
  <dialog class="frame sheet" ref="dialog" :aria-labelledby="id" @click.self="dialog.close()">
    <div @click.stop>
      <header class="row"><h2 :id="id">{{ title }}</h2>
        <button type="button" class="plain icon" aria-label="关闭" @click="dialog.close()"><Icon name="close" /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
