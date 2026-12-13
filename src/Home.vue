<script setup>
import { onMounted, ref } from 'vue'
import { site, text } from '../site.config.js'
import { startHomeEffects } from '../assets/home-effects.js'
import MedalBanner from './MedalBanner.vue'
import Icon from './Icon.vue'

const banner = ref(null)
defineExpose({ replay: () => banner.value?.replay() })
// This page stays mounted so the existing parallax, projections and embers
// keep a single set of observers when switching between pages.
onMounted(() => startHomeEffects(matchMedia('(prefers-reduced-motion: reduce)')))
</script>

<template>
  <section class="home-page" :aria-label="text('home')">
    <MedalBanner ref="banner" />
    <div class="banner-join" data-top-color="var(--home-dark)" aria-hidden="true">
      <div id="install-top-projection" class="pixel-transition install-top-transition" data-direction="up"></div>
    </div>

    <section class="install-scene" data-top-color="#715036" :aria-label="text('installTitle')">
      <img class="install-background" src="../assets/home/desert-background.webp" alt="" width="1536" height="1024" loading="lazy">
      <div class="install-haze" aria-hidden="true"></div>
      <div class="site-shell install-content">
        <img class="install-foreground" src="../assets/home/titan-foreground.webp" alt="" width="794" height="817" loading="lazy">
        <article class="frame panel install-panel">
          <h2>{{ text('installTitle') }}</h2>
          <p>{{ text('installLead') }}</p>
          <a class="frame action primary start-link" :href="site.links.installDocs" target="_blank" rel="noopener noreferrer">{{ text('start') }}<Icon name="arrow" /></a>
        </article>
      </div>
      <div class="install-near-dune" aria-hidden="true"></div>
    </section>
    <div id="install-projection" class="pixel-transition install-transition" aria-hidden="true"></div>

    <section class="community" aria-labelledby="community-title">
      <div class="site-shell">
        <article class="frame panel community-card">
          <div class="community-copy">
            <h2 id="community-title" v-text="text('communityTitle')"></h2>
            <p v-text="text('communityLead')"></p>
            <a class="frame action primary" :href="site.links.community" v-text="text('communityLink')" target="_blank" rel="noopener noreferrer"></a>
          </div>
          <a class="community-code" :href="site.links.community" target="_blank" rel="noopener noreferrer">
            <img src="../assets/home/community-qq.png" width="296" height="296" loading="lazy" alt="QQ群邀请二维码">
          </a>
        </article>
      </div>
      <canvas id="community-embers" aria-hidden="true"></canvas>
    </section>
  </section>
</template>
