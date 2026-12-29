import { getDocument, putDocument, requireArray } from './data.js'

export const getFamiliar = getDocument('familiar.json')

export const putFamiliar = putDocument('familiar.json', (body) => requireArray(body, 'words'))
