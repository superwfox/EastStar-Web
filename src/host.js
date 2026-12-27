import { ref, reactive, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { api, errorMessage } from './api.js'
import { text } from '../site.config.js'

export function useHost() {
  const session = ref(null)
  const signedIn = computed(()=>session.value?.user)
  const admin = computed(()=>signedIn.value?.canReview)
  const applications = ref([])
  const reviews = ref([])
  const initial = { name:'', host:'', port:37015, type:'casual', qq:'', description:'' }
  const draft = reactive({ ...initial })
  const editing = ref(null)
  const field = ref(null)
  const feedback = ref('')
  const busy = ref(false)
  const shownKey = ref(null)
  const limit = computed(()=>session.value?.serverNameMaxBytes)
  const bytes = computed(()=>new TextEncoder().encode(draft.name.trim()).length)
  const locked = computed(()=>editing.value?.status==='approved')
  let keyVersion = 0

  function hideKey() {
    keyVersion++
    shownKey.value = null
  }
  function reset() {
    editing.value = null
    Object.assign(draft,initial)
    feedback.value = ''
    hideKey()
  }
  function edit(server) {
    reset()
    editing.value = server
    for (const key in initial) draft[key] = server[key] ?? initial[key]
    nextTick(()=>field.value?.focus())
  }
  async function loadLists() {
    hideKey()
    const [mine, queue] = await Promise.all([api('applications'),admin.value ? api('review') : null])
    applications.value = mine.applications.filter(s=>s.status!=='withdrawn')
    reviews.value = queue?.applications || []
  }
  async function run(fn) {
    if (busy.value) return
    busy.value = true
    feedback.value = ''
    try { await fn() }
    catch (e) {
      feedback.value = errorMessage(e)
      if (e.message === 'signed_out') {
        session.value = null
        applications.value = reviews.value = []
        hideKey()
      }
    } finally { busy.value = false }
  }
  function load() {
    return run(async()=>{
      session.value = await api('session')
      const url = new URL(location.href)
      const code = url.searchParams.get('login')
      if (code && location.hash==='#host') {
        const status = url.searchParams.get('github_status')?.match(/^(0|[1-5]\d\d)\/(0|[1-5]\d\d)$/)
        feedback.value = code==='oauth_profile' && status
          ? text('oauthProfileStatus',{profile:status[1],token:status[2]})
          : errorMessage(new Error(code))
        url.searchParams.delete('login')
        url.searchParams.delete('github_status')
        history.replaceState(null,'',url)
      }
      if (signedIn.value) await loadLists()
    })
  }
  function logout() {
    hideKey()
    return run(async()=>{
      await api('logout','POST')
      reset()
      applications.value = reviews.value = []
      session.value = await api('session').catch(()=>null)
    })
  }
  function save() {
    if (limit.value && bytes.value>limit.value) {
      feedback.value = text('nameTooLong',{limit:limit.value})
      return
    }
    const old = editing.value
    const fields = []
    if (old?.status === 'approved') {
      if (draft.host.trim().toLowerCase() !== old.host) fields.push(' IP / 域名')
      if (Number(draft.port) !== old.port) fields.push('端口')
      if (fields.length && !window.confirm(text('confirmEndpoint',{fields:fields.join('和')}))) return
    }
    return run(async()=>{
      const data = {...draft,port:Number(draft.port)}
      if (old) await api('applications/'+old.id,'PATCH',{...data,revision:old.revision})
      else await api('applications','POST',data)
      reset()
      feedback.value = text(old && !fields.length?'saved':'submitted')
      await loadLists()
    })
  }
  function decide(record,status) {
    return run(async()=>{
      const path = status ? 'review/'+record.id : 'applications/'+record.id+'/withdraw'
      await api(path,'POST',{revision:record.revision,status})
      if (editing.value?.id===record.id) reset()
      feedback.value = text(status?'reviewed':'withdrawn')
      await loadLists()
    })
  }
  function removeServer(server) {
    if (busy.value || server.status !== 'approved') return
    hideKey()
    if (!window.confirm(text('confirmRemoval',server))) return
    return run(async()=>{
      await api('applications/'+server.id,'DELETE',{revision:server.revision})
      if (editing.value?.id===server.id) reset()
      applications.value = applications.value.filter(item=>item.id!==server.id)
      feedback.value = text('serverRemoved')
    })
  }
  function toggleKey(server) {
    const close = shownKey.value?.id===server.id
    hideKey()
    if (close) return
    const current = keyVersion
    return run(async()=>{
      const {code} = await api('applications/'+server.id+'/key','POST')
      if (current===keyVersion && !document.hidden) shownKey.value = {id:server.id,code}
    })
  }
  async function copyKey() {
    try {
      await navigator.clipboard.writeText(shownKey.value.code)
      feedback.value = text('copied')
    } catch { feedback.value = text('errors.unavailable') }
  }
  onMounted(()=>{
    document.addEventListener('visibilitychange',hideKey)
    window.addEventListener('pagehide',hideKey)
    load()
  })
  onBeforeUnmount(()=>{
    hideKey()
    document.removeEventListener('visibilitychange',hideKey)
    window.removeEventListener('pagehide',hideKey)
  })
  return {session,signedIn,admin,applications,reviews,draft,editing,field,feedback,busy,shownKey,limit,bytes,locked,
    load,logout,save,reset,edit,decide,removeServer,toggleKey,copyKey}
}
