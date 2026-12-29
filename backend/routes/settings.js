import { getDocument, putDocument, requireObject } from './data.js'

export const getSettings = getDocument('settings.json')

export const putSettings = putDocument('settings.json', (body) => requireObject(body, 'config'))
