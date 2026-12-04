import { getDocument, putDocument, requireArray } from './data.js'

export const getCustomWords = getDocument('custom-words.json')

export const putCustomWords = putDocument('custom-words.json', (body) => requireArray(body, 'words'))
