import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { api, dateLabel, errorMessage } from './api.js'
import { text } from '../site.config.js'

export function useReports() {
  const admin = ref(false)
  const mode = ref('reported')
  const updated = ref('')
  const search = ref('')
  const query = ref('')
  const results = ref([])
  const groups = ref([])
  const action = ref(null)
  const detail = ref(null)
  const dialog = ref(null)
  const next = ref(null)
  const busy = ref(false)
  const saving = ref(false)
  const message = ref('')
  const actionError = ref('')
  let version = 0, lookup = 0, ready = false

  async function load(append=false, refresh=false) {
    if (!ready) return
    const ticket = ++version
    const view = mode.value
    const endpoint = admin.value ? 'review/report-snapshot' : 'reports'
    const params = new URLSearchParams({ view })
    if (append) params.set('before',next.value)
    busy.value = true
    message.value = ''
    try {
      if (refresh && admin.value) await api(endpoint,'POST')
      const page = await api(endpoint+'?'+params,'GET',undefined,admin.value?'no-store':'default')
      if (ticket!==version) return
      const rows = page.groups.map(group=>({
        uid:group.target_uid, name:group.target_name || text('unknownPlayer'),
        banned:view==='banned', count:group.report_count,
        records:admin.value ? (group.records || []).map(r=>({
          id:r.id, by:r.reporter_name || text('unknownPlayer'), reason:r.reason || '',
          date:dateLabel(r.created_at), map:r.map, server:r.server_id
        })) : []
      }))
      groups.value = append ? groups.value.concat(rows) : rows
      next.value = page.next
      updated.value = page.refreshedAt ? text('reportsUpdated',{date:dateLabel(page.refreshedAt)}) : text('reportsNotRefreshed')
    } catch(e) {
      if (ticket===version) message.value = errorMessage(e)
    } finally {
      if (ticket===version) busy.value = false
    }
  }
  watch(search,()=>{lookup++; query.value=''; results.value=[]})
  async function find() {
    const term = search.value.trim()
    if (!term || !admin.value || mode.value!=='banned') return
    const ticket = ++lookup
    message.value = ''
    try {
      const data = await api('review/player-search?'+new URLSearchParams({q:term}))
      if (ticket!==lookup) return
      results.value = data.players.map(p=>({...p,name:p.username || text('unknownPlayer')}))
      query.value = term
    } catch(e) {
      if (ticket===lookup) message.value = errorMessage(e)
    }
  }
  watch(mode,()=>{
    lookup++
    search.value = query.value = updated.value = ''
    groups.value = results.value = []
    next.value = null
    dialog.value?.close()
    load()
  })
  onMounted(async()=>{
    busy.value = true
    try {
      const {user} = await api('session')
      admin.value = Boolean(user?.canReview)
      ready = true
      await load()
    } catch(e) {
      busy.value = false
      message.value = errorMessage(e)
    }
  })
  onBeforeUnmount(()=>{version++;lookup++;ready=false})

  function inspect(record) {
    detail.value=record
    action.value=null
    dialog.value.open()
  }
  function ask(player,record) {
    if (!admin.value || saving.value) return
    detail.value=null
    actionError.value=''
    const label = record ? 'deleteReport' : player.banned ? 'unbanPlayer':'banPlayer'
    const prompt = record ? 'confirmReportDeletion' : player.banned ? 'confirmUnban':'confirmBan'
    action.value={player,record,label,body:text(prompt,{name:player.name,reporter:record?.by})}
    dialog.value.open()
  }
  async function confirm() {
    if (!admin.value || saving.value) return
    saving.value=true
    const {player,record} = action.value
    try {
      if (record) await api('review/reports/'+record.id,'DELETE')
      else await api('review/player-ban','POST',{uid:player.uid,banned:!player.banned})
      dialog.value?.close()
      if (query.value) find()
      await load()
    } catch(e) {
      actionError.value=errorMessage(e)
    } finally { saving.value=false }
  }
  return {mode,admin,updated,search,query,results,groups,action,detail,dialog,next,busy,saving,message,actionError,
    load,find,inspect,ask,confirm}
}
