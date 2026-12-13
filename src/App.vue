<script setup>
import { ref, onBeforeUnmount, watch } from 'vue'
import { site, text } from '../site.config.js'
import Home from './Home.vue'
import Host from './Host.vue'
import Servers from './Servers.vue'
import Reports from './Reports.vue'
import Icon from './Icon.vue'

const pages = { home: Home, host: Host, servers: Servers, reports: Reports }
const order = Object.keys(pages)
function route() {
  const slug = location.hash.slice(1)
  return order.includes(slug) ? slug : 'home'
}
const page = ref(route())
const direction = ref('forward')
const home = ref(null)
function navigate() {
  const next = route()
  direction.value = order.indexOf(next) > order.indexOf(page.value) ? 'forward' : 'back'
  page.value = next
  window.scrollTo({ top: 0, behavior: 'instant' })
}
watch(page, value => {
  document.body.dataset.page = value
  document.title = text(value)+' · '+site.brand.name
}, { immediate: true })
window.addEventListener('hashchange', navigate)
onBeforeUnmount(() => window.removeEventListener('hashchange', navigate))
function restart() {
  if (page.value === 'home') {
    window.scrollTo({ top: 0, behavior: 'instant' })
    home.value.replay()
  }
}
</script>

<template>
  <header class="bar frame site-nav">
    <a class="brand" href="#home" @click="restart">
      <img src="../assets/EastStar.ico" width="36" height="36" alt="">{{ site.brand.name }}
    </a>
    <nav aria-label="主导航">
      <template v-for="key in order" :key="key">
        <a :href="'#'+key" :aria-current="page === key ? 'page' : undefined"
          @click="key === 'home' && restart()">{{ text(key) }}</a>
      </template>
      <a :href="site.links.installDocs" target="_blank" rel="noopener noreferrer">{{ text('download') }}</a>
      <a :href="site.links.docs" target="_blank" rel="noopener noreferrer">{{ text('docs') }}<Icon name="external" /></a>
    </nav>
  </header>

  <main :class="direction">
    <Home v-show="page === 'home'" ref="home" />
    <div v-if="page !== 'home'" class="workspace">
      <component :is="pages[page]" />
    </div>
  </main>
  <footer v-show="page === 'home'">
    <div class="site-shell site-footer"><span>{{ site.brand.name }}</span><p>{{ text('description') }}</p></div>
  </footer>
</template>
