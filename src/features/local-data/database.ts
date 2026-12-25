import type { Challenge, ChallengeCompletion, Collection, CollectionMemory, Memory, PhotoAsset } from './model'
import { CHALLENGE_CATALOG, REFERENCE_PHOTOS } from '../../data/challenges'

const DB_NAME = 'frame-local'
const DB_VERSION = 1
const STORE_NAMES = ['challenges', 'memories', 'assets', 'completions', 'collections', 'collectionMemories'] as const
let fallbackIdCounter = 0

function createId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  if (typeof globalThis.crypto?.getRandomValues === 'function') globalThis.crypto.getRandomValues(bytes)
  else {
    fallbackIdCounter += 1
    const seed = `${Date.now()}-${fallbackIdCounter}-${Math.random()}`
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256) ^ seed.charCodeAt(index % seed.length)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export type StoreName = (typeof STORE_NAMES)[number]
export type RecordByStore = {
  challenges: Challenge
  memories: Memory
  assets: PhotoAsset
  completions: ChallengeCompletion
  collections: Collection
  collectionMemories: CollectionMemory
}

let dbPromise: Promise<IDBDatabase> | undefined

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in window)) return Promise.reject(new Error('Este navegador no dispone de IndexedDB.'))
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('challenges')) db.createObjectStore('challenges', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('memories')) db.createObjectStore('memories', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'memoryId' })
      if (!db.objectStoreNames.contains('completions')) db.createObjectStore('completions', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('collections')) db.createObjectStore('collections', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('collectionMemories')) db.createObjectStore('collectionMemories', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la base local.'))
    request.onblocked = () => reject(new Error('Cierra otras ventanas de FRAME para actualizar la base local.'))
  }).catch((error: unknown) => {
    dbPromise = undefined
    throw error
  })
  return dbPromise!
}

export async function initializeLocalData(): Promise<{ persistent: boolean | null; usage: number | null; quota: number | null }> {
  await openDatabase()
  const savedChallenges = await getAll('challenges')
  if (savedChallenges.length === 0) {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('challenges', 'readwrite')
      for (const challenge of CHALLENGE_CATALOG) transaction.objectStore('challenges').put(challenge)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo preparar el catálogo de retos.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('La preparación del catálogo se canceló.'))
    })
  } else {
    // Replace the bundled catalogue while carrying older completions to their matching new prompts.
    const savedById = new Map(savedChallenges.map(challenge => [challenge.id, challenge]))
    const catalogChallenges = savedChallenges.filter(challenge => challenge.category !== 'Retos Personalizados')
    const catalogChanged = catalogChallenges.length !== CHALLENGE_CATALOG.length || CHALLENGE_CATALOG.some(challenge => {
      const saved = savedById.get(challenge.id)
      return !saved || saved.title !== challenge.title || saved.category !== challenge.category
    })
    if (catalogChanged) {
      const legacyChallengeTarget: Record<number, number> = {
        1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 61, 9: 41, 10: 101,
        11: 8, 12: 9, 13: 10, 14: 11, 15: 12, 16: 13, 17: 14, 18: 15, 19: 16,
        20: 17, 21: 18, 22: 26, 23: 27, 24: 42, 25: 29, 26: 19, 27: 128, 28: 127,
        29: 20, 30: 102, 31: 103,
      }
      const priorCompletions = await getAll('completions')
      const db = await openDatabase()
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(['challenges', 'completions'], 'readwrite')
        const challengeStore = transaction.objectStore('challenges')
        const completionStore = transaction.objectStore('completions')
        for (const saved of catalogChallenges) challengeStore.delete(saved.id)
        for (const challenge of CHALLENGE_CATALOG) challengeStore.put(challenge)
        for (const customChallenge of savedChallenges.filter(challenge => challenge.category === 'Retos Personalizados')) challengeStore.put(customChallenge)
        for (const completion of priorCompletions) {
          const legacyIndex = Number(completion.challengeId.match(/^challenge-(\d{1,2})$/)?.[1])
          const targetNumber = legacyChallengeTarget[legacyIndex]
          const target = targetNumber ? CHALLENGE_CATALOG.find(challenge => challenge.number === targetNumber) : undefined
          if (target && completion.challengeId !== target.id) {
            completionStore.delete(completion.id)
            completionStore.put({ ...completion, id: `completion-${target.id}`, challengeId: target.id })
          }
        }
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo actualizar el catálogo de retos.'))
        transaction.onabort = () => reject(transaction.error ?? new Error('La actualización del catálogo se canceló.'))
      })
    }
  }
  let persistent: boolean | null = null
  let usage: number | null = null
  let quota: number | null = null
  if (navigator.storage?.persist) {
    try { persistent = await navigator.storage.persist() } catch { persistent = false }
  }
  if (navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate()
      usage = estimate.usage ?? null
      quota = estimate.quota ?? null
    } catch { /* Storage estimates are optional and browser controlled. */ }
  }
  return { persistent, usage, quota }
}

export async function getAll<K extends StoreName>(store: K): Promise<RecordByStore[K][]> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll()
    request.onsuccess = () => resolve(request.result as RecordByStore[K][])
    request.onerror = () => reject(request.error ?? new Error(`No se pudo leer ${store}.`))
  })
}

export async function getAsset(memoryId: string): Promise<PhotoAsset | undefined> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction('assets', 'readonly').objectStore('assets').get(memoryId)
    request.onsuccess = () => resolve(request.result as PhotoAsset | undefined)
    request.onerror = () => reject(request.error ?? new Error('No se pudo leer la fotografía.'))
  })
}

export async function replaceAllData(data: {
  challenges: Challenge[]
  memories: Memory[]
  assets: PhotoAsset[]
  completions: ChallengeCompletion[]
  collections: Collection[]
  collectionMemories: CollectionMemory[]
}): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([...STORE_NAMES], 'readwrite')
    for (const store of STORE_NAMES) {
      const objectStore = transaction.objectStore(store)
      objectStore.clear()
      for (const record of data[store] as RecordByStore[typeof store][]) objectStore.put(record)
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo restaurar la copia.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('La restauración se canceló.'))
  })
}

export async function createCustomChallenge(title: string, existingChallenges: Challenge[]): Promise<Challenge> {
  const cleanTitle = title.trim()
  if (!cleanTitle) throw new Error('Escribe un título para el reto.')
  const challenge: Challenge = {
    id: createId(),
    number: Math.max(CHALLENGE_CATALOG.length, ...existingChallenges.map(item => item.number)) + 1,
    title: cleanTitle,
    description: '',
    category: 'Retos Personalizados',
    referenceImage: null,
    active: true,
    createdAt: new Date().toISOString(),
  }
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('challenges', 'readwrite')
    transaction.objectStore('challenges').add(challenge)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar el reto personalizado.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo guardar el reto personalizado.'))
  })
  return challenge
}

export async function completeChallengeWithPhoto(challenge: Challenge, file: Blob, preview?: Blob, point?: { latitude: number; longitude: number }, capturedAt?: string | null, description = ''): Promise<Memory> {
  if (!file.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen.')
  if (file.size > 100 * 1024 * 1024) throw new Error('La foto supera el límite de 100 MB.')
  const original = new Blob([await file.arrayBuffer()], { type: file.type })
  const db = await openDatabase()
  const now = new Date().toISOString()
  const memory: Memory = {
    id: createId(), title: challenge.title, description: description.trim(), capturedAt: capturedAt || null,
    latitude: point?.latitude ?? null, longitude: point?.longitude ?? null, locationName: null, favorite: false, createdAt: now,
  }
  const completion: ChallengeCompletion = {
    id: `completion-${challenge.id}`, challengeId: challenge.id, memoryId: memory.id,
    completedAt: now, note: '', stampId: null,
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['memories', 'assets', 'completions'], 'readwrite')
    transaction.objectStore('memories').add(memory)
    transaction.objectStore('assets').put({ memoryId: memory.id, original, mimeType: file.type, preview })
    transaction.objectStore('completions').add(completion)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(new Error(transaction.error?.message || 'No se pudo guardar la foto. Comprueba el espacio disponible en el dispositivo.'))
    transaction.onabort = () => reject(new Error(transaction.error?.message || 'No se pudo completar el reto. Comprueba el espacio disponible en el dispositivo.'))
  })
  return memory
}


export type SaveMemoryInput = {
  title: string
  description: string
  capturedAt: string | null
  locationName: string | null
  latitude?: number | null
  longitude?: number | null
  favorite?: boolean
  challenge?: Challenge | null
  collectionIds?: string[]
}

export async function saveMemoryWithPhoto(input: SaveMemoryInput, file: Blob, preview?: Blob): Promise<Memory> {
  if (!file.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen.')
  if (file.size > 100 * 1024 * 1024) throw new Error('La foto supera el límite de 100 MB.')
  const original = new Blob([await file.arrayBuffer()], { type: file.type })
  const db = await openDatabase()
  const now = new Date().toISOString()
  const memory: Memory = {
    id: createId(), title: input.title.trim() || 'Recuerdo', description: input.description.trim(),
    capturedAt: input.capturedAt || null, latitude: input.latitude ?? null, longitude: input.longitude ?? null,
    locationName: input.locationName?.trim() || null, favorite: input.favorite ?? false, createdAt: now,
  }
  const stores = ['memories', 'assets', 'collectionMemories', 'collections', ...(input.challenge ? ['completions'] : [])]
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(stores, 'readwrite')
    transaction.objectStore('memories').add(memory)
    transaction.objectStore('assets').put({ memoryId: memory.id, original, mimeType: file.type, preview })
    for (const collectionId of input.collectionIds ?? []) {
      transaction.objectStore('collectionMemories').add({ id: createId(), collectionId, memoryId: memory.id })
      const collectionStore=transaction.objectStore('collections');const coverRequest=collectionStore.get(collectionId);coverRequest.onsuccess=()=>{if(coverRequest.result&&!coverRequest.result.coverMemoryId){coverRequest.result.coverMemoryId=memory.id;collectionStore.put(coverRequest.result)}}
    }
    if (input.challenge) {
      transaction.objectStore('completions').add({ id: `completion-${input.challenge.id}`, challengeId: input.challenge.id, memoryId: memory.id, completedAt: now, note: '', stampId: null } satisfies ChallengeCompletion)
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(new Error(transaction.error?.message || 'No se pudo guardar la foto. Comprueba el espacio disponible en el dispositivo.'))
    transaction.onabort = () => reject(new Error(transaction.error?.message || 'No se pudo guardar el recuerdo. Comprueba el espacio disponible en el dispositivo.'))
  })
  return memory
}

export async function updateMemory(memory: Memory): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('memories', 'readwrite')
    transaction.objectStore('memories').put(memory)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo actualizar el recuerdo.'))
  })
}

export async function removeMemoryFromChallenge(memoryId: string): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['completions'], 'readwrite')
    const store = transaction.objectStore('completions')
    const request = store.getAll()
    request.onsuccess = () => request.result.filter((item: ChallengeCompletion) => item.memoryId === memoryId).forEach((item: ChallengeCompletion) => store.delete(item.id))
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo desvincular el reto.'))
  })
}

export async function setMemoryCollections(memoryId: string, collectionIds: string[]): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['collectionMemories','collections'], 'readwrite')
    const store = transaction.objectStore('collectionMemories')
    const request = store.getAll()
    request.onsuccess = () => {
      request.result.filter((item: CollectionMemory) => item.memoryId === memoryId).forEach((item: CollectionMemory) => store.delete(item.id))
      collectionIds.forEach((collectionId) => { store.add({ id: createId(), collectionId, memoryId });const collections=transaction.objectStore('collections');const request=collections.get(collectionId);request.onsuccess=()=>{if(request.result&&!request.result.coverMemoryId){request.result.coverMemoryId=memoryId;collections.put(request.result)}} })
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudieron actualizar las colecciones.'))
  })
}


export async function createCollection(name: string, description = ''): Promise<void> {
  const cleanName = name.trim()
  if (!cleanName) throw new Error('Escribe un nombre para la colección.')
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('collections', 'readwrite')
    transaction.objectStore('collections').add({ id: createId(), name: cleanName, description: description.trim(), coverMemoryId: null, createdAt: new Date().toISOString() } satisfies Collection)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo crear la colección.'))
  })
}


export async function replaceMemoryPhoto(memoryId: string, file: Blob, preview?: Blob): Promise<void> {
  if (!file.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen.')
  if (file.size > 100 * 1024 * 1024) throw new Error('La foto supera el límite de 100 MB.')
  const original = new Blob([await file.arrayBuffer()], { type: file.type })
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['assets', 'memories'], 'readwrite')
    transaction.objectStore('assets').put({ memoryId, original, mimeType: file.type, preview })
    const memories = transaction.objectStore('memories')
    const request = memories.get(memoryId)
    request.onsuccess = () => { if (request.result) memories.put({ ...request.result, photoUpdatedAt: new Date().toISOString() } satisfies Memory) }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo sustituir la foto.'))
  })
}

export async function getExamplePhoto(referenceImage: string): Promise<Blob> {
  const photoUrl = REFERENCE_PHOTOS[referenceImage]
  if (!photoUrl) throw new Error('No hay foto de ejemplo para este reto.')
  const response = await fetch(photoUrl)
  if (!response.ok) throw new Error('No se pudo cargar la foto de ejemplo.')
  return await response.blob()
}

export async function seedDemoData(): Promise<void> {
  const db = await openDatabase()
  const existingCompletions = await getAll('completions')
  const completedChallengeIds = new Set(existingCompletions.map(item => item.challengeId))
  const challenges = CHALLENGE_CATALOG.filter(challenge => !completedChallengeIds.has(challenge.id)).slice(0, 6)
  if (!challenges.length) throw new Error('Todos los retos de ejemplo ya están completados. Puedes probar las fotos desde el Álbum.')
  const now = new Date()
  const records = await Promise.all(challenges.map(async (challenge, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, Math.max(1, now.getDate() - index * 2), 12)
    const memory: Memory = { id: `frame-demo-${challenge.id}`, title: challenge.title, description: 'Recuerdo de ejemplo para probar FRAME.', capturedAt: date.toISOString(), latitude: null, longitude: null, locationName: index === 0 ? 'Cabo de Gata, España' : null, favorite: index === 0, createdAt: date.toISOString(), demo: true }
    const photo = await getExamplePhoto(challenge.referenceImage || '')
    return { challenge, memory, photo, date }
  }))
  const collection: Collection = { id: 'frame-demo-collection', name: 'Momentos para recordar', description: 'Colección de prueba', coverMemoryId: records[0].memory.id, createdAt: now.toISOString(), demo: true }
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['memories', 'assets', 'completions', 'collections', 'collectionMemories'], 'readwrite')
    const memories = transaction.objectStore('memories')
    const assets = transaction.objectStore('assets')
    const completions = transaction.objectStore('completions')
    const links = transaction.objectStore('collectionMemories')
    transaction.objectStore('collections').put(collection)
    records.forEach(({ challenge, memory, photo, date }, index) => {
      memories.put(memory)
      assets.put({ memoryId: memory.id, original: photo, mimeType: 'image/jpeg' })
      completions.put({ id: `completion-${challenge.id}`, challengeId: challenge.id, memoryId: memory.id, completedAt: date.toISOString(), note: '', stampId: null } satisfies ChallengeCompletion)
      if (index < 3) links.put({ id: `frame-demo-link-${index}`, collectionId: collection.id, memoryId: memory.id })
    })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudieron cargar los datos de ejemplo.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('No se pudieron cargar los datos de ejemplo.'))
  })
}

export async function removeDemoData(): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['memories', 'assets', 'completions', 'collections', 'collectionMemories'], 'readwrite')
    const memories = transaction.objectStore('memories')
    const assets = transaction.objectStore('assets')
    const completions = transaction.objectStore('completions')
    const collections = transaction.objectStore('collections')
    const links = transaction.objectStore('collectionMemories')
    memories.getAll().onsuccess = event => {
      const demoIds = new Set((event.target as IDBRequest<Memory[]>).result.filter(memory => memory.demo).map(memory => memory.id))
      demoIds.forEach(id => { memories.delete(id); assets.delete(id) })
      completions.getAll().onsuccess = completionEvent => (completionEvent.target as IDBRequest<ChallengeCompletion[]>).result.filter(item => demoIds.has(item.memoryId)).forEach(item => completions.delete(item.id))
      links.getAll().onsuccess = linkEvent => (linkEvent.target as IDBRequest<CollectionMemory[]>).result.filter(item => demoIds.has(item.memoryId) || item.collectionId === 'frame-demo-collection').forEach(item => links.delete(item.id))
    }
    collections.delete('frame-demo-collection')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudieron quitar los datos de ejemplo.'))
  })
}
