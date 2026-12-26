const paths: Record<string, string> = {
  lift:'<path d="M3 7 21 2M3 9l18-3M6 14V7.5a1.6 1.6 0 0 1 3.2 0V14m3.3-1V8m-10 7h19a10 10 0 0 1-19 0ZM8 22h8"/>',
  film:'<circle cx="12" cy="12" r="9.25"/><path d="M10 8.1 16 12 10 15.9Z" stroke-width="1.3" fill="currentColor"/>',
  cube:'<path d="M12 2 3 7v10l9 5 9-5V7zm0 20V12M3 7l9 5 9-5M7.5 4.5l9 5"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="4.8" transform="rotate(-25 12 12)"/><path d="M7.4 8a6 6 0 1 1 7.1 9.4M11 18a6 6 0 0 1-4.7-4.7"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',
  plate:'<ellipse cx="12" cy="12" rx="9.1" ry="9.1"/><circle cx="12" cy="12" r="5.6"/>',
  focus:'<path d="M3 8V4h4M17 4h4v4m0 8v4h-4M3 16v4h4M6.5 11.5a5.5 5.5 0 0 0 11 0zM10 17.5h4M12 11l6-4m-3 4 4-2"/>',
  tag:'<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="8" cy="8" r="1.25"/>',
  globe:'<circle cx="12" cy="12" r="9.4"/><ellipse cx="12" cy="12" rx="4.3" ry="9.3"/><path d="M3 12h18"/>',
  tiles: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4"/>',
  compare: '<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4 4-4-4 4-4"/>',
  compass: '<circle cx="12" cy="12" r="9.3"/><path d="m16.3 7.7-2.4 6.2-6.2 2.4 2.4-6.2Z"/>',
  graph: '<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10.5 7.6-4 7.7m7-7.7 4 7.7M8 18h8"/>',
  book: '<path d="M12 6C9 4 6 3.4 2 4.3v14.4c3.6-1 7-.4 10 1.5 3-1.9 6.4-2.5 10-1.5V4.3C18 3.4 15 4 12 6Zm0 0v14"/>',
  star: '<path d="M6 4.2A1.8 1.8 0 0 1 7.8 2.4h8.4A1.8 1.8 0 0 1 18 4.2v17l-6-4.6-6 4.6Z"/>',
  heart: '<path d="M12 20.2S2.2 14.6 2.2 8.9c0-5.5 6.7-7.9 9.8-3.2 3.1-4.7 9.8-2.3 9.8 3.2 0 5.7-9.8 11.3-9.8 11.3Z"/>',
  search: '<circle cx="10.3" cy="10.3" r="7.1"/><path d="m15.5 15.5 5.4 5.4"/>',
  info: '<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5m0-9v.4"/>',
  help: '<circle cx="12" cy="12" r="9.4"/><path d="M9.2 9a2.8 2.8 0 1 1 4.5 2.2c-1.1.7-1.7 1-1.7 2.5m0 3h.01"/>',
  pin: '<path d="M19.5 10c0 5.5-7.5 11.4-7.5 11.4S4.5 15.5 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  rice: '<path d="M6 22c4-6 6-12 13-17M9.4 17.4c-5.1.3-6.2-3.1-6.2-6.1 4.2.5 6.1 2.4 6.2 6.1ZM12 13c-4.2-.7-4.4-4-3.5-7 3.4 1.1 4.1 3.2 3.5 7ZM15.6 8.1C14.8 4.3 17 2.7 21 2c-.3 4-1.6 6-5.4 6.1ZM9.7 17.3c3.1-1.7 6.6-1.1 8.3 1.9-3.6 2-6.4 1.6-8.3-1.9ZM13 12.1c2.6-2.1 5.7-2 8.2.3-3.2 2.5-6 2.6-8.2-.3Z"/>',
  chili: '<path d="M3 19c6-1.8 7.8-5.8 9.3-10.6 1.2-3.9 7.6-3.1 7.6 1.1 0 5.8-7.4 11.8-16.9 10.6Z"/><path d="M12.8 7.8c2 .1 5.1 1.7 6.9 3.5M17 6c0-2 1.7-3.6 4-3.6"/>',
  pot: '<path d="M4 11h16v3.4a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6ZM2 13h2m16 0h2M4.2 8c1.1-1.3 3-2.8 7.8-2.8s6.7 1.5 7.8 2.8H4.2ZM10.7 2.5h2.6M12 3v2"/>',
  leaf: '<path d="M5 18C1 12 4 6 11 5c4-.6 7-1.1 9-3 1 10-1 17-9 18a7 7 0 0 1-6-2Zm-2 4C5 17 9 14 15 9m-5 5v-4m-2 6h6"/>',
  filter: '<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  shuffle: '<path d="M3 6h2.7c4.6 0 7.3 12 12 12H21m-3-3 3 3-3 3M3 18h2.7c1.6 0 3-1.5 4.4-3.6m4.1-5.3C15.4 7.3 16.4 6 17.7 6H21m-3-3 3 3-3 3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  back: '<path d="m10 5-7 7 7 7M4 12h17"/>',
  go: '<path d="m14 5 7 7-7 7M20 12H3"/>',
  ext: '<path d="M14 4h6v6m0-6L10 14m-1-9H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  share: '<path d="M12 15V3m-5 5 5-5 5 5M5 11H4v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9h-1"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  minus: '<path d="M5 12h14"/>',
  center: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.7"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
  expand: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>',
  collapse: '<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  bowl: '<path d="M2 11h20c-.8 5.5-4.3 8-10 8S2.8 16.5 2 11Zm6.5 10h7M9 8c-3-2.2 2-3.7-.3-6m5 6c-3-2.2 2-3.7-.3-6m2.8 9 5.4-7"/>',
  sources: '<path d="M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm-1 15a3 3 0 0 1 3-3h12M8 7h7m-7 4h4"/>',
  home: '<path d="m2 11 10-8 10 8M5 9v12h5v-6h4v6h5V9"/>',
}
export function icon(name: string, size = 18, fill = false) {
  return `<svg aria-hidden="true" class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths[name] ?? ''}</svg>`
}
export const logo = `<svg viewBox="0 0 54 54" class="seal" aria-hidden="true" fill="none">
  <path d="M7.2 3.2Q25 2.2 46.3 3.6C49.8 3.8 51.1 6 51.2 9.4L51 44.4Q51 50.9 44 51.2L8 51Q3 51 3 44L3.4 9Q3.3 3.5 7.2 3.2Z" fill="currentColor"/>
  <path d="M5.1 33 5.4 9Q5.6 5.3 10 5.5l32-.1m7 12-.2 27q-.1 4.5-5.1 4.1L14 49" stroke="#fff1d2" opacity=".65" stroke-width=".8"/>
  <g stroke="#fff6e6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10.4 28.9c2.2 7.5 7.7 11 15.8 11.4 8.3-.4 14.1-4.6 16.2-11.5-5 2-25.6 2.5-32 .1Z" fill="#fff6e6" stroke-width="1.2"/>
    <path d="M11.4 26.2q14.4-3.9 29 .2m-20 16.1h11.3M29.9 18.7l12.7-8.5M31 21.4l13.1-7.2" stroke-width="2.1"/>
    <path d="M18 22c-5-5.4 4.6-6.4.7-12m6.4 11.8c-4.5-4.6 4-5.7.9-10.5" stroke-width="2"/>
  </g></svg>`
