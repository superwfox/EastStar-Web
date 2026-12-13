<script setup>
import { text } from '../site.config.js'
defineProps({ options: Object, label: String })
const selected = defineModel()
</script>
<template>
  <div role="group" :aria-label="label" class="segments frame">
    <button v-for="(key,value) in options" type="button" :key="value" :aria-pressed="value === selected"
      @click="selected = value">{{ text(key) }}</button>
  </div>
</template>
