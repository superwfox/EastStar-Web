<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { playMedal } from './medal.js'
import material from '../assets/home/aurum-medal-material.png'
import plate from './brandplate-material.png'
import { text } from '../site.config.js'

const canvas = ref(null)
const fallback = ref(false)
let player
onMounted(async () => {
  try {
    const image = new Image()
    image.src = material
    const logo = new Image()
    logo.src = plate
    await Promise.all([image.decode(), logo.decode()])
    if (canvas.value) player = playMedal(canvas.value, image, logo)
  } catch (error) {
    console.warn(error)
    fallback.value = true
  }
})
onBeforeUnmount(() => player?.stop())
defineExpose({ replay: () => player?.replay() })
</script>

<template>
  <div class="medal-banner" role="img" :aria-label="text('heroMedal')">
    <img v-if="fallback" src="../assets/home/aurum-medal.webp" alt="">
    <canvas v-else ref="canvas"></canvas>
  </div>
</template>

<style scoped>
.medal-banner { height: 100svh; min-height: 610px; display: grid; place-items: center; background: #000; }
canvas { width: 100%; height: 100%; display: block; min-width: 0; min-height: 0; }
img { width: min(75vh, 85vw); }
</style>
