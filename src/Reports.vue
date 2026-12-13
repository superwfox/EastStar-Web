<script setup>
import { useReports } from './reports.js'
import { text } from '../site.config.js'
import Icon from './Icon.vue'
import Segments from './Segments.vue'
import Sheet from './Sheet.vue'

const {mode,admin,updated,search,query,results,groups,action,detail,dialog,next,busy,saving,message,actionError,
  load,find,inspect,ask,confirm} = useReports()
</script>
<template>
  <section>
    <div class="heading"><h1>{{ text('reports') }}</h1>
      <Segments v-model="mode" :options="{reported:'reportedPlayers',banned:'bannedPlayers'}" :label="text('reports')" />
    </div>
    <section v-if="admin && mode==='banned'" class="frame panel lookup">
      <form class="row" @submit.prevent="find">
        <label for="lookup">{{ text('findRegisteredPlayer') }}</label>
        <span class="entry frame"><input id="lookup" v-model="search" type="search" required :placeholder="text('playerSearchPlaceholder')" /></span>
        <button class="frame action"><Icon name="search" />{{ text('searchPlayers') }}</button>
      </form>
      <template v-if="query">
        <p v-if="!results.length">{{ text('noPlayerMatches') }}</p>
        <div v-for="player in results" :key="player.uid" class="row matched">
          <strong>{{ player.name }} <small>UID {{ player.uid }}</small></strong>
          <span v-if="player.banned" class="accent">{{ text('bannedPlayers') }}</span>
          <button v-else class="frame action" @click="ask(player)">{{ text('banPlayer') }}</button>
        </div>
      </template>
    </section>
    <div class="row list-tools">
      <span>{{ message || (busy ? text('loading') : updated) }}</span>
      <button v-if="admin" class="plain" :disabled="busy" @click="load(false,true)"><Icon name="refresh"/>{{ text('refreshReports') }}</button>
    </div>
    <div class="report-stack" :key="mode">
      <p v-if="!groups.length && !busy && !message">{{ text(mode==='reported'?'noReports':'noBannedPlayers') }}</p>
      <article v-for="(player,index) in groups" :key="player.uid ?? index" class="frame panel">
        <div class="row">
          <div>
            <h2>{{ player.name }} <small class="accent" v-if="player.banned">{{ text('bannedPlayers') }}</small></h2>
            <p>{{ text('reportCount',{count:player.count}) }}<code v-if="admin">UID {{ player.uid }}</code></p>
          </div>
          <button class="frame action" v-if="admin" @click="ask(player)">{{ text(player.banned?'unbanPlayer':'banPlayer') }}</button>
        </div>
        <div v-if="admin && player.records.length" class="entry-grid">
          <article v-for="entry in player.records" :key="entry.id" class="frame inset report">
            <div class="row">
              <h3>{{ text('reportAuthor',{reporter:entry.by}) }}</h3>
              <button v-if="!player.banned" class="plain icon" :aria-label="text('deleteReport')" :title="text('deleteReport')" @click="ask(player,entry)"><Icon name="close" /></button>
            </div>
            <p>{{ entry.reason }}</p>
            <div class="row"><small>{{ entry.date }}</small>
              <button v-if="entry.reason.length>25" class="plain accent" @click="inspect(entry)">{{ text('readReport') }}</button>
            </div>
          </article>
        </div>
      </article>
    </div>
    <button v-if="next!=null" class="frame action more" :disabled="busy" @click="load(true)">{{ text('moreReports') }}</button>
    <Sheet ref="dialog" :title="detail ? text('reportAuthor',{reporter:detail.by}) : text(action?.label || 'reports')">
      <small v-if="detail">{{ [detail.date,detail.map,detail.server].filter(Boolean).join(' · ') }}</small>
      <p>{{ detail?.reason || action?.body }}</p>
      <p v-if="action && actionError" role="alert">{{ actionError }}</p>
      <div v-if="action" class="actions confirm">
        <button class="plain" @click="dialog.close()">{{ text('cancelReportAction') }}</button>
        <button class="frame action primary" :disabled="saving" @click="confirm">{{ text(action.label) }}</button>
      </div>
    </Sheet>
  </section>
</template>
