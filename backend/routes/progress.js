import { getDocument, putDocument, requireObject } from './data.js'

export const getProgress = getDocument('progress.json')

export const putProgress = putDocument('progress.json', (body) => requireObject(body, 'levels'))
