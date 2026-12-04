import { getDocument, putDocument, requireArray } from './data.js'

export const getMistakes = getDocument('mistakes.json')

export const putMistakes = putDocument('mistakes.json', (body) => requireArray(body, 'words'))
