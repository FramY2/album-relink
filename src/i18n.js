// The same language state is used by the editor and its local file readers.
// The exported album gets its own, independent language in the manifest.
let language = 'en'

export function getLanguage() {
  return language
}

export function setLanguage(next) {
  language = next === 'it' ? 'it' : 'en'
}

export function tr(en, it) {
  return language === 'it' ? it : en
}
