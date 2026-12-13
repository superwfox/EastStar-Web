<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { text, copy } from '../site.config.js'
import { api, dateLabel, errorMessage } from './api.js'
import Icon from './Icon.vue'
import Segments from './Segments.vue'

const mode = ref('online')
const options = { casual:'casual', formal:'formal', offline:'serverOffline', online:'serverOnline' }
const servers = ref([])
const addresses = ref(false)
const loading = ref(false)
const error = ref('')
const visible = computed(() => servers.value.filter(s => mode.value === 'online' ? s.online : mode.value === 'offline' ? !s.online : s.type===mode.value))
const total = computed(() => visible.value.reduce((sum,s)=>sum+(s.playerCount ?? 0),0))
let timer, stopped = false

async function refresh() {
  if (loading.value || stopped || document.hidden) return
  clearTimeout(timer)
  loading.value = true
  try {
    const result = await api('servers')
    addresses.value = result.canViewAddresses === true
    servers.value = result.servers
    error.value = ''
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
    if (!document.hidden && !stopped) timer = setTimeout(refresh,30000)
  }
}
function visibility() {
  if (document.hidden) clearTimeout(timer)
  else refresh()
}
onMounted(() => {
  document.addEventListener('visibilitychange',visibility)
  refresh()
})
onBeforeUnmount(() => {
  stopped = true
  clearTimeout(timer)
  document.removeEventListener('visibilitychange',visibility)
})
function placeTip(event) {
  const card = event.currentTarget
  const rect = card.getBoundingClientRect()
  const space = card.querySelector('[role=tooltip]').offsetHeight+24
  card.classList.toggle('tip-below',rect.top < space && innerHeight-rect.bottom > rect.top)
}
</script>
<template>
  <section>
    <div class="heading"><h1>{{ text('servers') }}</h1><Segments v-model="mode" :options="options" label="服务器筛选" /></div>
    <div class="row list-tools">
      <span role="status">{{ error || (loading && !servers.length ? text('loading') : text('serverCount',{count:visible.length})) }}
        <template v-if="visible.some(s=>s.playerCount!=null)"> · {{ total }} 位铁驭在线</template>
      </span>
      <button class="plain" :disabled="loading" @click="refresh"><Icon name="refresh" />{{ text('refresh') }}</button>
    </div>
    <p v-if="!visible.length && !loading && !error">{{ text('noServers') }}</p>
    <div class="server-grid" :key="mode">
      <article v-for="s in visible" :key="s.id" class="frame panel server" tabindex="0"
        :aria-describedby="'server-tip-'+s.id" @mouseenter="placeTip" @focusin="placeTip">
        <div class="row">
          <small :class="{online:s.online}">{{ text(s.online?'serverOnline':'serverOffline') }}</small>
          <small>{{ text(s.type) }}</small>
        </div>
        <h2>{{ s.name }}</h2>
        <p>{{ s.description }}</p>
        <code v-if="addresses && s.host">{{ s.host }}:{{ s.port }}</code>
        <div class="row metrics">
          <span><Icon name="map" />{{ copy.maps[s.map] || s.map || '—' }}</span>
          <span><Icon name="users" />{{ s.playerCount ?? '—' }} / {{ s.maxPlayers ?? '—' }}</span>
        </div>
        <div class="capacity" aria-hidden="true" :style="{ '--slots': s.maxPlayers || 1 }">
          <span v-for="slot in (s.maxPlayers || 0)" :key="slot" :class="{ occupied: slot <= s.playerCount }"></span>
        </div>
        <div class="guide server-tip" role="tooltip" :id="'server-tip-'+s.id">
          <span><Icon name="upload" />{{ text(s.matchData ? 'matchDataOn' : 'matchDataOff') }}</span>
          <a v-if="s.qq?.startsWith('https://qm.qq.com/')" :href="s.qq" target="_blank" rel="noopener noreferrer"><Icon name="chat" />{{ text('qqGroup') }} ↗</a>
          <span v-else><Icon name="chat" />{{ text('qqLabel',{value:s.qq || '未填写'}) }}</span>
          <span><Icon name="clock" />更新于 <strong>{{ dateLabel(s.updatedAt ?? s.lastProbedAt ?? s.lastRegisteredAt) }}</strong></span>
        </div>
      </article>
    </div>
  </section>
</template>
