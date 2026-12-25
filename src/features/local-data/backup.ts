import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { getAll, replaceAllData } from './database'
import type { Challenge, ChallengeCompletion, Collection, CollectionMemory, FrameBackup, Memory, PhotoAsset } from './model'

function isBackup(value: unknown): value is FrameBackup {
  if (!value || typeof value !== 'object') return false
  const backup = value as Partial<FrameBackup>
  return backup.format === 'FRAME_BACKUP' && backup.version === 1 &&
    Array.isArray(backup.challenges) && Array.isArray(backup.memories) &&
    Array.isArray(backup.completions) && Array.isArray(backup.collections) &&
    Array.isArray(backup.collectionMemories) && Array.isArray(backup.assetIds) &&
    !!backup.assetTypes && typeof backup.assetTypes === 'object'
}

export async function exportBackup(): Promise<Uint8Array> {
  const [challenges, memories, storedAssets, completions, collections, collectionMemories] = await Promise.all([
    getAll('challenges'), getAll('memories'), getAll('assets'), getAll('completions'), getAll('collections'), getAll('collectionMemories'),
  ])
  const assetIds = storedAssets.map((asset) => asset.memoryId)
  const assetTypes: Record<string, string> = {}
  const previewAssetTypes: Record<string, string> = {}
  const editedAssetIds = storedAssets.filter(asset => asset.preview).map(asset => asset.memoryId)
  const manifest: FrameBackup = {
    format: 'FRAME_BACKUP', version: 1, exportedAt: new Date().toISOString(),
    challenges, memories, completions, collections, collectionMemories, assetIds, editedAssetIds, assetTypes, previewAssetTypes,
  }
  const entries: Record<string, Uint8Array> = { 'frame.json': strToU8(JSON.stringify(manifest)) }
  for (const memoryId of assetIds) {
    const asset = storedAssets.find((item) => item.memoryId === memoryId)
    if (!asset) continue
    entries[`photos/${memoryId}`] = new Uint8Array(await asset.original.arrayBuffer())
    assetTypes[memoryId] = asset.mimeType
    if (asset.preview) {
      entries[`photos-edited/${memoryId}`] = new Uint8Array(await asset.preview.arrayBuffer())
      previewAssetTypes[memoryId] = asset.preview.type || 'image/jpeg'
    }
  }
  entries['frame.json'] = strToU8(JSON.stringify(manifest))
  return zipSync(entries, { level: 0 })
}

export async function importBackup(file: File): Promise<{ memories: number; photos: number }> {
  if (file.size > 2_000_000_000) throw new Error('El archivo supera el límite de importación de 2 GB.')
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const manifestFile = archive['frame.json']
  if (!manifestFile) throw new Error('El archivo no contiene una copia FRAME válida.')
  let parsed: unknown
  try { parsed = JSON.parse(strFromU8(manifestFile)) } catch { throw new Error('El índice de la copia está dañado.') }
  if (!isBackup(parsed)) throw new Error('La versión o estructura de esta copia FRAME no es compatible.')

  const assets: PhotoAsset[] = []
  for (const memoryId of parsed.assetIds) {
    const bytes = archive[`photos/${memoryId}`]
    if (!bytes) continue
    const mimeType = parsed.assetTypes[memoryId] ?? 'application/octet-stream'
    const previewBytes = archive[`photos-edited/${memoryId}`]
    const previewMimeType = parsed.previewAssetTypes?.[memoryId] ?? 'image/jpeg'
    assets.push({ memoryId, original: new Blob([bytes], { type: mimeType }), mimeType, ...(previewBytes ? { preview: new Blob([previewBytes], { type: previewMimeType }) } : {}) })
  }

  await replaceAllData({
    challenges: parsed.challenges as Challenge[], memories: parsed.memories as Memory[], assets,
    completions: parsed.completions as ChallengeCompletion[], collections: parsed.collections as Collection[],
    collectionMemories: parsed.collectionMemories as CollectionMemory[],
  })
  return { memories: parsed.memories.length, photos: assets.length }
}

export function downloadBackup(bytes: Uint8Array): void {
  const blob = new Blob([bytes], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `FRAME-copia-${new Date().toISOString().slice(0, 10)}.frame.zip`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
