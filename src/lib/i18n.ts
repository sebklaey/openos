// OpenOS i18n — runtime translation layer.
// Auto-detects the user's language (navigator.language), translates the whole
// rendered UI (text nodes, placeholders, titles, aria-labels) via exact-match
// dictionaries, and keeps translating dynamically rendered content through a
// MutationObserver. Brand names, code, URLs and anything inside <code>/<pre>
// or [data-no-i18n] are never touched. Manual override: localStorage 'openos-lang'
// or ?lang=ja|zh|hi|de|en.

export type Lang = 'en' | 'de' | 'ja' | 'zh' | 'hi'

const STORAGE_KEY = 'openos-lang'

export function detectLang(): Lang {
  try {
    const url = new URL(window.location.href)
    const qp = url.searchParams.get('lang')
    if (qp && ['en', 'de', 'ja', 'zh', 'hi'].includes(qp)) return qp as Lang
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && ['en', 'de', 'ja', 'zh', 'hi'].includes(saved)) return saved as Lang
    const nav = (window.navigator.language || 'en').toLowerCase()
    if (nav.startsWith('ja')) return 'ja'
    if (nav.startsWith('zh')) return 'zh'
    if (nav.startsWith('hi')) return 'hi'
    if (nav.startsWith('de')) return 'de'
  } catch { /* SSR / no window */ }
  return 'en'
}

export function setLang(lang: Lang) {
  try { window.localStorage.setItem(STORAGE_KEY, lang) } catch { /* private mode */ }
}

export type Dict = Record<string, string>
export type Dictionaries = Partial<Record<Exclude<Lang, 'en'>, Dict>>

let activeDict: Dict | null = null
let activeLang: Lang = 'en'
let observer: MutationObserver | null = null
let scheduled = false

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

function skipElement(el: Element | null): boolean {
  while (el) {
    const tag = el.tagName
    if (tag === 'CODE' || tag === 'PRE' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') return true
    if (el instanceof HTMLElement && el.dataset && 'noI18n' in el.dataset) return true
    el = el.parentElement
  }
  return false
}

function translateString(s: string): string | null {
  if (!activeDict) return null
  const key = norm(s)
  if (key.length < 2) return null
  const hit = activeDict[key]
  if (!hit) return null
  // preserve leading/trailing whitespace of the original node
  const lead = s.match(/^\s*/)?.[0] ?? ''
  const trail = s.match(/\s*$/)?.[0] ?? ''
  return lead + hit + trail
}

function translateTextNodes(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let n = walker.nextNode()
  while (n) { nodes.push(n as Text); n = walker.nextNode() }
  for (const t of nodes) {
    if (!t.nodeValue || !t.nodeValue.trim()) continue
    const parent = t.parentElement
    if (!parent || skipElement(parent)) continue
    // skip already-translated nodes (marked on the parent)
    if (parent.dataset.i18nDone === norm(t.nodeValue)) continue
    const out = translateString(t.nodeValue)
    if (out !== null && out !== t.nodeValue) {
      t.nodeValue = out
      parent.dataset.i18nDone = norm(out)
    }
  }
}

function translateAttributes(root: ParentNode) {
  const els = root.querySelectorAll('[placeholder], [title], [aria-label]')
  els.forEach((el) => {
    if (skipElement(el)) return
    for (const attr of ['placeholder', 'title', 'aria-label'] as const) {
      const v = el.getAttribute(attr)
      if (!v) continue
      const out = translateString(v)
      if (out !== null && out !== v) el.setAttribute(attr, out)
    }
  })
}

function run() {
  scheduled = false
  if (!activeDict) return
  translateTextNodes(document.body)
  translateAttributes(document.body)
  document.documentElement.lang = activeLang
}

export function scheduleTranslate() {
  if (scheduled) return
  scheduled = true
  // setTimeout, not requestAnimationFrame: rAF never fires in background tabs,
  // so the translation would silently never run there.
  setTimeout(run, 50)
}

export function initI18n(dictionaries: Dictionaries): Lang {
  activeLang = detectLang()
  ;(window as unknown as { __i18n?: object }).__i18n = {
    lang: activeLang,
    hasDict: activeLang !== 'en' && !!dictionaries[activeLang],
    dictKeys: Object.keys(dictionaries),
  }
  if (activeLang === 'en') return activeLang // source language — nothing to do
  activeDict = dictionaries[activeLang] ?? null
  if (!activeDict) return 'en'
  // initial pass after first paint
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleTranslate)
  } else {
    scheduleTranslate()
  }
  observer = new MutationObserver(() => scheduleTranslate())
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true })
  return activeLang
}
