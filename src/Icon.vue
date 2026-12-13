<script setup>
defineProps({ name: String })
const paths = {
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  upload: 'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
  external: 'M5 19 19 5M6 5h13v13',
  close: 'M5 5l14 14M19 5 5 19',
  shield: 'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5ZM8 12l3 3 5-6',
  book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  chat: 'M21 12a9 9 0 1 0-16 5l-1 5 5-2a9 9 0 0 0 12-8ZM8 12h.1M12 12h.1M16 12h.1',
  refresh: 'M20 5v6h-6M20 11a8 8 0 1 0-1 5',
  users: 'M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M5 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M17 3q6 4 0 8M19 14q4 1 3 7',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
  check: 'm4 12 5 5L20 6',
  search: 'M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0ZM16 16l6 6',
  host: 'M3 3h18v7H3zM3 14h18v7H3zM7 6.5h1M7 17.5h1',
  arrow: 'M3 12h18m-7-7 7 7-7 7'
}
</script>
<template><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="paths[name]" /></svg></template>
