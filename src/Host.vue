<script setup>
import { useHost } from './host.js'
import { text } from '../site.config.js'
import Icon from './Icon.vue'
import Segments from './Segments.vue'

const {session,signedIn,admin,applications,reviews,draft,editing,field,feedback,busy,shownKey,limit,bytes,locked,
  load,logout,save,reset,edit,decide,removeServer,toggleKey,copyKey} = useHost()
</script>

<template>
  <section>
    <div class="heading"><h1>{{ text('host') }}</h1>
      <div v-if="signedIn" class="row"><span>{{ text('account',{login:signedIn.login}) }}</span><button class="plain" @click="logout" :disabled="busy">{{ text('logout') }}</button></div>
    </div>
    <div class="host-layout">
      <article class="frame panel prep">
        <h2><Icon name="host" />{{ text('preparation') }}</h2>
        <p>{{ text('hostLead') }}</p>
        <div class="connection-options">
          <div v-for="key in ['publicDevice','frp']" :key="key" class="frame inset">
            <h3>{{ text(key) }}</h3><p>{{ text(key+'Text') }}</p>
          </div>
        </div>
      </article>
      <article v-if="!signedIn" class="frame panel login-card">
        <div>
          <h2>{{ text('application') }}</h2>
          <p v-if="session">{{ text(session.loginAvailable?'loginRequired':'errors.oauth_unavailable') }}</p>
          <p v-else-if="busy">{{ text('loading') }}</p>
        </div>
        <a v-if="session?.loginAvailable" class="frame action primary" href="/api/site/auth/github">{{ text('login') }}<Icon name="arrow" /></a>
        <button v-else-if="!busy" class="frame action" @click="load">{{ text('refresh') }}</button>
      </article>
      <form v-else class="frame panel settings" @submit.prevent="save">
        <div class="row">
          <h2>{{ editing ? '编辑服务器' : text('application') }}</h2>
          <Segments v-if="!locked" v-model="draft.type" :label="text('type')" :options="{ casual:'casual',formal:'formal' }" />
          <span v-else>{{ text(draft.type) }}</span>
        </div>
        <small>{{ text(draft.type+'Text') }}</small>
        <div class="endpoints">
          <label class="field">{{ text('address') }}<span class="frame entry"><input v-model="draft.host" maxlength="253" placeholder="play.example.com" required :disabled="locked"></span></label>
          <label class="field">{{ text('port') }}<span class="frame entry"><input v-model="draft.port" type="number" min="1" max="65535" required :disabled="locked"></span></label>
        </div>
        <label class="field">{{ text('name') }} <small v-if="limit">{{ text('nameBytes',{count:bytes,limit}) }}</small><span class="frame entry"><input v-model="draft.name" ref="field" required minlength="2" placeholder="例如 晨星训练场"></span></label>
        <label class="field">{{ text('qq') }}<span class="frame entry"><input v-model="draft.qq" maxlength="160" placeholder="群号或邀请链接"></span></label>
        <label class="field">{{ text('intro') }}<span class="frame entry"><textarea v-model="draft.description" maxlength="300" rows="2" /></span></label>
        <div class="actions">
          <small>{{ text('publishFields') }}</small>
          <button v-if="editing" class="plain" type="button" @click="reset">{{ text('cancel') }}</button>
          <button class="frame action primary" type="submit" :disabled="busy"><Icon name="check" />{{ text(editing ? 'save' : 'submit') }}</button>
        </div>
      </form>
    </div>
    <p class="feedback" role="status">{{ feedback }}</p>
    <template v-if="signedIn">
      <section v-for="section in (admin ? ['mine','review'] : ['mine'])" :key="section" class="collection">
        <h2>{{ text(section) }}</h2>
        <p v-if="section==='mine' && !applications.length && !busy">{{ text('noApplications') }}</p>
        <p v-if="section==='review' && !reviews.length">{{ text('noReviews') }}</p>
        <article v-for="server in (section==='mine' ? applications : reviews)" :key="server.id" class="frame panel row">
          <div>
            <h3>{{ server.name }} <small class="accent">{{ text(server.status) }}</small></h3>
            <p>{{ text(server.type) }} · {{ server.host }}:{{ server.port }}</p>
            <p v-if="section==='review'">{{ text('applicants',{login:server.login}) }}</p>
            <p v-if="server.description">{{ server.description }}</p>
            <a v-if="server.qq?.startsWith('https://qm.qq.com/')" class="accent" :href="server.qq" target="_blank" rel="noopener noreferrer">{{ text('qqGroup') }} ↗</a>
            <p v-else-if="server.qq">{{ text('qqLabel',{value:server.qq}) }}</p>
            <div v-if="section==='mine' && shownKey?.id===server.id">
              <code>{{ shownKey.code }}</code>
              <button class="plain accent" @click="copyKey">{{ text('copyKey') }}</button>
            </div>
          </div>
          <div class="actions" v-if="section === 'mine' && ['pending','approved'].includes(server.status)">
            <button v-if="server.status === 'pending'" class="plain" @click="decide(server)" :disabled="busy">{{ text('withdraw') }}</button>
            <button v-else class="plain" @click="removeServer(server)" :disabled="busy">{{ text('removeServer') }}</button>
            <button v-if="server.status === 'approved'" class="plain" @click="toggleKey(server)" :disabled="busy" :aria-expanded="shownKey?.id===server.id">{{ text(shownKey?.id === server.id ? 'hideKey' : 'showKey') }}</button>
            <button class="frame action" @click="edit(server)" :disabled="busy">{{ text('edit') }}</button>
          </div>
          <div v-else-if="section==='review'" class="actions">
            <button v-for="status in ['rejected','approved']" :key="status" class="frame action" :class="{ primary:status==='approved' }"
              @click="decide(server,status)" :disabled="busy || server.status !== 'pending'">{{ text(status==='approved' ? 'approve':'reject') }}</button>
          </div>
        </article>
      </section>
    </template>
  </section>
</template>
