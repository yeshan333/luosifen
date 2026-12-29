import type { Locale } from './i18n.ts'

// A share from a downloaded HTML file, a WebView or a local preview must never
// disclose the user's file path, the current query string or a private host.
// The build supplies the public base including any project path, without
// a trailing slash. Dish and chapter paths always start with a slash.
declare const __ATLAS_ORIGIN__: string
export const publicOrigin=typeof __ATLAS_ORIGIN__==='undefined'?'https://fenatlas.surge.sh':__ATLAS_ORIGIN__

export const tourPath=(lang:Locale,chapter:number)=>'/tour/'+lang.toLowerCase()+'/'+chapter+'/'
export const xIntent=(text:string,url:string)=>
  'https://x.com/intent/tweet?text='+encodeURIComponent(text)+'&url='+encodeURIComponent(url)
