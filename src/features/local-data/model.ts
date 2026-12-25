export type Challenge = {
  id: string
  number: number
  title: string
  description: string
  category: string
  referenceImage: string | null
  active: boolean
  createdAt?: string
}

export type Memory = {
  id: string
  title: string
  description: string
  capturedAt: string | null
  latitude: number | null
  longitude: number | null
  locationName: string | null
  favorite: boolean
  createdAt: string
  demo?: boolean
  photoUpdatedAt?: string
}

export type PhotoAsset = { memoryId: string; original: Blob; mimeType: string; preview?: Blob }
export type ChallengeCompletion = { id: string; challengeId: string; memoryId: string; completedAt: string; note: string; stampId: string | null }
export type Collection = { id: string; name: string; description: string; coverMemoryId: string | null; createdAt: string; demo?: boolean }
export type CollectionMemory = { id: string; collectionId: string; memoryId: string }

export type FrameBackup = {
  format: 'FRAME_BACKUP'
  version: 1
  exportedAt: string
  challenges: Challenge[]
  memories: Memory[]
  completions: ChallengeCompletion[]
  collections: Collection[]
  collectionMemories: CollectionMemory[]
  assetIds: string[]
  editedAssetIds?: string[]
  assetTypes: Record<string, string>
  previewAssetTypes?: Record<string, string>
}
