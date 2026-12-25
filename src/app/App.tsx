import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import exifr from 'exifr'
import type { TouchEvent as ReactTouchEvent } from 'react'
import {
  CalendarDays, Camera, Check, ChevronLeft, ChevronRight, Compass, Download, Upload, Share2, GraduationCap,
  Home, Images, Map, MapPin, Search, X, Target, BookOpen, MoreHorizontal, Heart, Shuffle,
  Plane, TreePine, Dog, Building2, Palette, LockKeyhole, UsersRound, UserRound, Film, FolderOpen, CircleHelp, Sun, Moon, Plus, Medal, Globe2,
} from 'lucide-react'
import { CHALLENGE_CATALOG, CHALLENGE_GROUPS, CHALLENGE_TOTAL, REFERENCE_PHOTOS } from '../data/challenges'
import { downloadBackup, exportBackup, importBackup } from '../features/local-data/backup'
import { completeChallengeWithPhoto, createCustomChallenge, getAll, getAsset, initializeLocalData, saveMemoryWithPhoto, updateMemory, removeMemoryFromChallenge, createCollection, replaceMemoryPhoto, setMemoryCollections } from '../features/local-data/database'
import type { Challenge, ChallengeCompletion, Collection, CollectionMemory, Memory } from '../features/local-data/model'

type Screen = 'home' | 'challenges' | 'achievements' | 'add' | 'album' | 'map' | 'learn'
type StoredState = { challenges: Challenge[]; memories: Memory[]; completions: ChallengeCompletion[]; collections: Collection[]; collectionMemories: CollectionMemory[] }

function ChallengePhoto({ challenge, className = '' }: { challenge: Challenge; className?: string }) {
  const photo = challenge.referenceImage ? REFERENCE_PHOTOS[challenge.referenceImage] : undefined
  if (!photo) return <div className={`challenge-photo challenge-photo-empty ${className}`} aria-hidden="true"><Camera size={20} /></div>
  return (
    <div className={`challenge-photo ${className}`} aria-hidden="true">
      <img src={photo} alt="" loading="lazy" decoding="async" />
    </div>
  )
}

function HomeSamplePhoto() {
  return <div className="home-sample-photo" aria-hidden="true"><img src={REFERENCE_PHOTOS.sunset} alt="" decoding="async" /></div>
}

function PhotoMemory({ memory, label }: { memory: Memory; label: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let active = true
    let objectUrl: string | undefined
    void getAsset(memory.id).then((asset) => {
      if (active && asset) { objectUrl = URL.createObjectURL(asset.preview ?? asset.original); setUrl(objectUrl) }
    }).catch(() => undefined)
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [memory.id, memory.photoUpdatedAt])
  return url ? <img className="memory-image" src={url} alt={label} loading="lazy" decoding="async" /> : <div className="memory-image memory-image-missing"><Camera size={25} /><span>{label}</span></div>
}

function ChallengePendingArtwork({ category, className = '' }: { category: string; className?: string }) {
  const CategoryIcon = category === 'Retos Personalizados' ? UserRound
    : category === 'Viajes y lugares' ? Plane
    : category === 'Naturaleza y paisajes' ? TreePine
    : category === 'Animales' ? Dog
    : category === 'Ciudades, objetos y escenas' ? Building2
    : category === 'Técnicas y creatividad fotográfica' ? Camera
    : category === 'Retos de color' ? Palette
    : UsersRound
  return <div className={`challenge-pending-art ${className}`} aria-hidden="true">{category === 'Nosotros' ? <svg className="challenge-category-mark couple-category-mark" viewBox="0 0 64 64" fill="none"><circle cx="18" cy="13" r="6" fill="currentColor"/><circle cx="46" cy="13" r="6" fill="currentColor"/><path d="M8 47V35c0-7 4-12 10-12s10 5 10 12v12M36 47V35c0-7 4-12 10-12s10 5 10 12v12" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/><path d="M20 30l12 10 12-10M18 47h28" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></svg> : <CategoryIcon className="challenge-category-mark" strokeWidth={1.35}/>}</div>
}

function ChallengeCard({ challenge, completed, memory, onOpen }: { challenge: Challenge; completed: boolean; memory?: Memory; onOpen: (challenge: Challenge) => void }) {
  return (
    <article className={`challenge-card ${completed ? 'is-completed' : ''}`}>
      <button className="challenge-card-main" onClick={() => onOpen(challenge)} type="button" aria-label={`Abrir reto ${challenge.number}: ${challenge.title}`}>
        <div className="challenge-card-photo">
          {completed && memory ? <PhotoMemory memory={memory} label={challenge.title} /> : <ChallengePendingArtwork category={challenge.category} />}
          <span className="challenge-card-number">{String(challenge.number).padStart(2, '0')}</span>
          <div className="challenge-card-caption">{challenge.title}</div>
        </div>
      </button>
      <button className={`challenge-status ${completed ? 'done' : ''}`} onClick={() => onOpen(challenge)} type="button" aria-label={`${completed ? 'Reto completado' : 'Reto pendiente'}; abrir ${challenge.title}`} title={completed ? 'Ver reto completado' : 'Ver reto pendiente'}>
        {completed ? <Check size={19} strokeWidth={3.6} /> : <LockKeyhole size={15} strokeWidth={2.2} />}
      </button>
    </article>
  )
}

function ChallengeDetail({ challenge, completed, memory, onComplete, onReplace, onClose }: { challenge: Challenge; completed: boolean; memory?: Memory; onComplete: (challenge: Challenge, file: File, point: { latitude: number; longitude: number }, capturedAt: string | null, description: string) => Promise<void>; onReplace: (memoryId: string, file: File, point?: { latitude: number; longitude: number }) => Promise<void>; onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const swipeStartY = useRef<number | null>(null)
  const swipeDistanceRef = useRef(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pendingPhoto, setPendingPhoto] = useState<File>()
  const [pendingPreview, setPendingPreview] = useState('')
  const [pendingPoint, setPendingPoint] = useState<{ latitude: number; longitude: number }>()
  const [pendingDate, setPendingDate] = useState(localDateInput)
  const [pendingNote, setPendingNote] = useState('')
  const [readingGps, setReadingGps] = useState(false)
  const [swipeDistance, setSwipeDistance] = useState(0)
  useEffect(() => {
    const body = document.body
    const root = document.documentElement
    const scrollY = window.scrollY
    const previous = { overflow: body.style.overflow, position: body.style.position, top: body.style.top, width: body.style.width, rootOverflow: root.style.overflow }
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.width = '100%'
    root.style.overflow = 'hidden'
    return () => {
      body.style.overflow = previous.overflow
      body.style.position = previous.position
      body.style.top = previous.top
      body.style.width = previous.width
      root.style.overflow = previous.rootOverflow
      window.scrollTo(0, scrollY)
    }
  }, [])
  const handleTouchStart = (event: ReactTouchEvent<HTMLElement>) => {
    swipeStartY.current = event.currentTarget.scrollTop <= 0 ? event.touches[0]?.clientY ?? null : null
    swipeDistanceRef.current = 0
  }
  const handleTouchMove = (event: ReactTouchEvent<HTMLElement>) => {
    if (swipeStartY.current === null) return
    const distance = event.touches[0].clientY - swipeStartY.current
    if (distance > 0) {
      event.preventDefault()
      swipeDistanceRef.current = distance
      setSwipeDistance(distance)
    } else {
      swipeDistanceRef.current = 0
      setSwipeDistance(0)
    }
  }
  const handleTouchEnd = () => {
    const shouldClose = swipeDistanceRef.current > 90
    swipeStartY.current = null
    swipeDistanceRef.current = 0
    setSwipeDistance(0)
    if (shouldClose) onClose()
  }
  useEffect(() => { if (!pendingPhoto) { setPendingPreview(''); return } const url = URL.createObjectURL(pendingPhoto); setPendingPreview(url); return () => URL.revokeObjectURL(url) }, [pendingPhoto])
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <section className="challenge-detail" style={{ transform: swipeDistance ? `translateY(${swipeDistance}px)` : undefined }} role="dialog" aria-modal="true" aria-labelledby="challenge-detail-title" onClick={(event) => event.stopPropagation()} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd}>
        <div className="challenge-detail-grabber" aria-hidden="true" />
        <button className="detail-close" type="button" aria-label="Cerrar detalle" onClick={onClose}><X size={19} /></button>
        {completed && memory ? <PhotoMemory memory={memory} label={challenge.title} /> : <div className="challenge-detail-pending"><ChallengePendingArtwork category={challenge.category}/></div>}
        <div className="detail-body">
          <div className="detail-kicker">{challenge.category === 'Retos Personalizados' ? 'RETO PERSONALIZADO' : `RETO ${String(challenge.number).padStart(2, '0')} / ${CHALLENGE_TOTAL}`} <span className={completed ? 'detail-done' : ''}>{completed ? 'Completado' : 'Pendiente'}</span></div>
          <h2 id="challenge-detail-title">{challenge.title}</h2>
          <p className="detail-category">{challenge.category}</p>
      <div className="detail-meta">
            <div><CalendarDays size={16} /><span>Fecha <strong>{completed && memory ? new Date(memory.capturedAt || memory.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pendiente'}</strong></span></div>
            <div><MapPin size={16} /><span>Ubicación <strong>{memory?.locationName || (memory?.latitude != null && memory.longitude != null ? 'Coordenadas guardadas' : completed ? 'Sin ubicación' : 'Se elegirá al añadir la foto')}</strong></span></div>
          </div>
          {challenge.description && <p className="detail-note">{challenge.description}</p>}
          {(!completed || memory) && <>
            <p className="detail-hint">{completed ? 'Puedes sustituir la fotografía de este recuerdo.' : 'Elige una foto para guardar este recuerdo y completar el reto.'}</p>
            <input ref={inputRef} className="visually-hidden" type="file" accept="image/*" onChange={async (event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (!file) return
              setPendingPhoto(file); setPendingPoint(undefined); setError(''); setReadingGps(true)
              setPendingDate(localDateInput()); setPendingNote('')
              try {
                const [gps, metadata] = await Promise.all([exifr.gps(file), exifr.parse(file, ['DateTimeOriginal', 'CreateDate'])])
                if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) setPendingPoint({ latitude: gps.latitude, longitude: gps.longitude })
                const exifDate = metadata?.DateTimeOriginal || metadata?.CreateDate
                if (exifDate instanceof Date && Number.isFinite(exifDate.getTime())) setPendingDate(localDateInput(exifDate))
              } catch { /* The date can still be set manually when the photo has no metadata. */ } finally { setReadingGps(false) }
            }} />
            {!pendingPhoto ? <button type="button" className="complete-challenge-button" disabled={busy} onClick={() => inputRef.current?.click()}><Camera size={19} />{completed ? 'Sustituir fotografía' : 'Añadir foto y completar'}</button> : <>
              {pendingPreview&&<img className="challenge-pending-photo" src={pendingPreview} alt="Foto elegida para el reto"/>}
              {!completed && <div className="challenge-photo-details"><label className="field-label">Fecha de la foto<input type="date" value={pendingDate} onChange={event=>setPendingDate(event.target.value)}/></label><label className="field-label">Nota <span>(opcional)</span><textarea rows={2} value={pendingNote} onChange={event=>setPendingNote(event.target.value)} placeholder="Añade una nota sobre este reto"/></label></div>}
              <p className="challenge-location-instruction">{readingGps ? 'Buscando ubicación en los metadatos…' : pendingPoint ? 'Ubicación GPS detectada. Puedes corregirla tocando el mapa.' : 'Toca el mapa en el lugar de la foto para poner la chincheta roja.'}</p>
              <OpenStreetMapView places={[]} initialCoords={pendingPoint} selectedKey={pendingPoint?'challenge-point':undefined} onSelect={()=>undefined} onMapPick={setPendingPoint}/>
              <div className="challenge-location-actions"><button type="button" onClick={()=>inputRef.current?.click()}>Cambiar foto</button><button type="button" className="complete-challenge-button" disabled={busy||readingGps||!pendingPoint} onClick={async()=>{if(!pendingPhoto||!pendingPoint)return;setBusy(true);setError('');try{if(completed&&memory)await onReplace(memory.id,pendingPhoto,pendingPoint);else await onComplete(challenge,pendingPhoto,pendingPoint,pendingDate?new Date(`${pendingDate}T12:00:00`).toISOString():null,pendingNote)}catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar la foto.')}finally{setBusy(false)}}}><Camera size={18}/>{busy?'Guardando…':completed?'Guardar foto y ubicación':'Guardar ubicación y completar'}</button></div>
            </>}
            {error && <p className="detail-error" role="alert">{error}</p>}
            <p className="detail-hint">La foto y las coordenadas se guardan en este dispositivo.</p>
          </>}
        </div>
      </section>
    </div>
  )
}

function HomeScreen({ state, onChallenges, onOpenChallenge, onOpenMemory, onAlbum, onAdd, onTutorial, darkMode, onToggleTheme }: { state: StoredState; onChallenges: () => void; onOpenChallenge: (challenge: Challenge) => void; onOpenMemory: (memory: Memory) => void; onAlbum: () => void; onAdd: () => void; onTutorial: () => void; darkMode: boolean; onToggleTheme: () => void }) {
  const completedIds = new Set(state.completions.map((item) => item.challengeId))
  const latestCompletedRecord = [...state.completions]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .map((completion) => ({
      completion,
      memory: state.memories.find((item) => item.id === completion.memoryId),
      challenge: state.challenges.find((item) => item.id === completion.challengeId),
    }))
    .find((record) => record.memory && record.challenge)
  const latestMemory = latestCompletedRecord?.memory
  const latestChallenge = latestCompletedRecord?.challenge
  const recentMemories = [...state.memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)
  const nextChallenge = state.challenges.find((item) => !completedIds.has(item.id))
  const personalChallengeIds = new Set(state.challenges.filter(challenge => challenge.category === 'Retos Personalizados').map(challenge => challenge.id))
  const regularCompleted = state.completions.filter(completion => !personalChallengeIds.has(completion.challengeId)).length
  const progress = Math.round((Math.min(regularCompleted, CHALLENGE_TOTAL) / CHALLENGE_TOTAL) * 100)

  return (
    <div className="home-screen">
      <header className="home-header">
        <a className="wordmark" href="#inicio" aria-label="ChispiLog, inicio">ChispiLog</a>
        <div className="header-actions">
          <button className="home-theme-button" type="button" onClick={onToggleTheme} aria-label={darkMode ? 'Activar modo claro' : 'Activar modo oscuro'} title={darkMode ? 'Modo claro' : 'Modo oscuro'}>{darkMode ? <Moon size={18}/> : <Sun size={18}/>}</button>
          <button className="home-help-button" type="button" onClick={onTutorial} aria-label="Abrir tutorial" title="Tutorial"><CircleHelp size={18}/></button>
          <button className="home-add-button" type="button" onClick={onAdd} aria-label="Añadir recuerdo" title="Añadir recuerdo"><Plus size={21}/></button>
        </div>
      </header>

      <section className="welcome-block">
        <h1>Explora, captura<br className="mobile-break" /> y colecciona.</h1>
      </section>

      {latestMemory ? (
        <button type="button" className="last-memory-card" onClick={() => onOpenMemory(latestMemory)}>
          <PhotoMemory memory={latestMemory} label={latestMemory.title || latestChallenge?.title || 'Recuerdo'} />
          <span className="memory-gradient" />
          <span className="memory-label"><small>ÚLTIMO RECUERDO</small><strong>{latestMemory.title || latestChallenge?.title || 'Un momento para recordar'}</strong><span>{latestMemory.locationName || (latestChallenge ? 'Reto completado' : 'Ver recuerdo')} <ChevronRight size={17} /></span></span>
        </button>
      ) : (
        <button type="button" className="last-memory-card home-sample-card" onClick={onChallenges} aria-label="Ver el reto de ejemplo, Un atardecer">
          <HomeSamplePhoto />
          <span className="memory-gradient" />
          <span className="memory-label"><small>RETO DE EJEMPLO</small><strong>Un atardecer</strong><span>Completa tu primer reto <ChevronRight size={17} /></span></span>
        </button>
      )}

      <section className="progress-card" aria-label={`${regularCompleted} de ${CHALLENGE_TOTAL} retos principales completados`}>
        <div className="progress-ring" style={{ '--progress': `${progress}%` } as CSSProperties}><span>{regularCompleted}</span></div>
        <div className="progress-copy"><strong>{regularCompleted} / {CHALLENGE_TOTAL}</strong><span>Retos completados</span><div className="progress-track"><i style={{ width: `${progress}%` }} /></div></div>
        <span className="progress-percent">{progress} %</span>
      </section>

      <section className="next-section">
        <div className="section-heading"><h2>Próximo reto</h2><span>{nextChallenge ? `N.º ${String(nextChallenge.number).padStart(2, '0')}` : 'Completados'}</span></div>
        {nextChallenge ? (
            <button type="button" className="next-challenge-card" onClick={() => onOpenChallenge(nextChallenge)}>
            <ChallengePhoto challenge={nextChallenge} className="next-challenge-photo" />
            <span className="next-challenge-title"><small>{String(nextChallenge.number).padStart(2, '0')} · {nextChallenge.category}</small><strong>{nextChallenge.title}</strong></span>
            <ChevronRight size={19} />
          </button>
        ) : <p className="section-empty">Todos los retos disponibles están completados.</p>}
      </section>

      <section className="recent-section">
        <div className="section-heading"><h2>Recuerdos recientes</h2><button type="button" onClick={onAlbum}>Ver álbum <ChevronRight size={15} /></button></div>
        {recentMemories.length ? <div className="recent-memory-strip">{recentMemories.map((memory) => <button type="button" className="recent-memory" key={memory.id} onClick={() => onOpenMemory(memory)}><PhotoMemory memory={memory} label={memory.title || 'Recuerdo'} /><span>{memory.title || 'Recuerdo'}</span></button>)}</div> : <div className="recent-empty"><span className="recent-empty-mark"><Images size={17} /></span><span>Tus recuerdos guardados aparecerán aquí.</span></div>}
      </section>

    </div>
  )
}

function ChallengesScreen({ state, onOpenChallenge, onAchievements }: { state: StoredState; onOpenChallenge: (challenge: Challenge) => void; onAchievements: () => void }) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [category, setCategory] = useState('Todas')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const completedIds = useMemo(() => new Set(state.completions.map((item) => item.challengeId)), [state.completions])
  const completionByChallenge = useMemo(() => new globalThis.Map(state.completions.map(completion => [completion.challengeId, completion])), [state.completions])
  const memoryById = useMemo(() => new globalThis.Map(state.memories.map(memory => [memory.id, memory])), [state.memories])
  const groupCategories = useMemo(() => [...CHALLENGE_GROUPS.map(group => group.category), ...(state.challenges.some(challenge => challenge.category === 'Retos Personalizados') ? ['Retos Personalizados'] : [])], [state.challenges])
  const categories = useMemo(() => ['Todas', ...groupCategories], [groupCategories])
  const totalChallenges = state.challenges.length
  const personalChallenges = state.challenges.filter(challenge => challenge.category === 'Retos Personalizados')
  const personalCompleted = personalChallenges.filter(challenge => completedIds.has(challenge.id)).length
  const personalProgress = personalChallenges.length ? Math.round(personalCompleted / personalChallenges.length * 100) : 0
  const completedCount = state.completions.length
  const counts = { all: totalChallenges, pending: Math.max(0, totalChallenges - completedCount), completed: completedCount }
  const pendingChallenges = state.challenges.filter((challenge) => !completedIds.has(challenge.id))
  const suggestRandomChallenge = () => {
    if (pendingChallenges.length) onOpenChallenge(pendingChallenges[Math.floor(Math.random() * pendingChallenges.length)])
  }
  const shown = state.challenges.filter((challenge) => {
    const complete = completedIds.has(challenge.id)
    const matchesStatus = filter === 'all' || (filter === 'completed' ? complete : !complete)
    const searchText = `${challenge.title} ${challenge.category}`.toLocaleLowerCase('es')
    const matchesQuery = searchText.includes(query.toLocaleLowerCase('es'))
    const matchesCategory = category === 'Todas' || challenge.category === category
    return matchesStatus && matchesQuery && matchesCategory
  })

  return (
    <div className="challenges-screen">
      <header className="retos-header"><h1>Retos</h1><div className="retos-header-actions"><button className="achievements-open-button" type="button" aria-label="Abrir hitos" title="Hitos" onClick={onAchievements}><Medal size={20}/></button>{pendingChallenges.length > 0 && <button className="surprise-button" type="button" aria-label="Reto al azar" title="Reto al azar" onClick={suggestRandomChallenge}><Shuffle size={17}/><span>Reto al azar</span></button>}<button type="button" aria-label={searchOpen ? 'Cerrar búsqueda' : 'Buscar reto'} onClick={() => { setSearchOpen(open => !open); if (searchOpen) setQuery('') }}><Search size={23} strokeWidth={1.8}/></button></div></header>
      {searchOpen&&<label className="challenge-search"><Search size={19} strokeWidth={1.8} /><input autoFocus type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar reto" aria-label="Buscar reto por nombre" />{query && <button type="button" aria-label="Borrar búsqueda" onClick={() => setQuery('')}><X size={15} /></button>}</label>}
      <div className="challenge-filters" role="tablist" aria-label="Filtrar retos">
        <button type="button" role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>Todos <span>{counts.all}</span></button>
        <button type="button" role="tab" aria-selected={filter === 'pending'} className={filter === 'pending' ? 'selected' : ''} onClick={() => setFilter('pending')}>Pendientes <span>{counts.pending}</span></button>
        <button type="button" role="tab" aria-selected={filter === 'completed'} className={filter === 'completed' ? 'selected' : ''} onClick={() => setFilter('completed')}>Completados <span>{counts.completed}</span></button>
      </div>
      <div className="category-filter-row"><button type="button" className="category-filter-button" aria-label={category === 'Todas' ? 'Filtrar por categoría' : `Categoría seleccionada: ${category}`} aria-expanded={categoryOpen} onClick={() => setCategoryOpen(true)}><span>Filtrar</span><ChevronRight size={16}/></button>{category !== 'Todas' && <button type="button" className="category-clear-button" onClick={() => setCategory('Todas')}>Quitar filtro</button>}</div>
      {categoryOpen && <CategoryPicker categories={categories} selected={category} onSelect={(value) => { setCategory(value); setCategoryOpen(false) }} onClose={() => setCategoryOpen(false)}/>}
      {shown.length ? <div className="challenge-groups">{groupCategories.map((groupCategory) => {
        const groupChallenges = shown.filter((challenge) => challenge.category === groupCategory)
        if (!groupChallenges.length) return null
        return <section className={`challenge-category-section ${groupCategory === 'Retos Personalizados' ? 'custom-challenges-section' : ''}`} key={groupCategory}><h2>{groupCategory}</h2><div className="challenge-grid">{groupChallenges.map((challenge) => {
          const completion = completionByChallenge.get(challenge.id)
          const memory = completion ? memoryById.get(completion.memoryId) : undefined
          return <ChallengeCard key={challenge.id} challenge={challenge} completed={!!completion} memory={memory} onOpen={onOpenChallenge} />
        })}</div>{groupCategory === 'Retos Personalizados' && personalChallenges.length > 0 && <div className="custom-progress-card" aria-label={`${personalCompleted} de ${personalChallenges.length} retos personalizados completados`}><div className="custom-progress-heading"><strong>Progreso personalizado</strong><span>{personalCompleted} / {personalChallenges.length}</span></div><div className="custom-progress-track"><i style={{width:`${personalProgress}%`}}/></div></div>}</section>
      })}</div> : <div className="no-results"><Search size={24} /><strong>No encontramos retos</strong><span>Prueba otro nombre o categoría.</span></div>}
    </div>
  )
}

const ACHIEVEMENT_CONTINENTS = ['África', 'Asia', 'Europa', 'América del Norte', 'América del Sur', 'Oceanía', 'Antártida']
const COUNTRY_CONTINENTS: Record<string, string[]> = {
  'África': 'Argelia|Angola|Benín|Botsuana|Burkina Faso|Burundi|Cabo Verde|Camerún|Chad|Comoras|Congo|Egipto|Eritrea|Esuatini|Etiopía|Gabón|Gambia|Ghana|Guinea|Kenia|Lesoto|Liberia|Libia|Madagascar|Malaui|Mali|Marruecos|Mauricio|Mauritania|Mozambique|Namibia|Níger|Nigeria|Ruanda|Senegal|Seychelles|Sierra Leona|Somalia|Sudáfrica|Sudán|Tanzania|Togo|Túnez|Uganda|Zambia|Zimbabue'.split('|'),
  'Asia': 'Afganistán|Arabia Saudí|Armenia|Azerbaiyán|Bangladés|Baréin|Birmania|Brunéi|Bután|Camboya|Catar|China|Chipre|Corea del Norte|Corea del Sur|Emiratos Árabes Unidos|Filipinas|Georgia|India|Indonesia|Irak|Irán|Israel|Japón|Jordania|Kazajistán|Kirguistán|Kuwait|Laos|Líbano|Malasia|Maldivas|Mongolia|Nepal|Omán|Pakistán|Singapur|Siria|Sri Lanka|Tailandia|Taiwán|Tayikistán|Timor Oriental|Turkmenistán|Uzbekistán|Vietnam|Yemen'.split('|'),
  'Europa': 'Albania|Alemania|Andorra|Austria|Bélgica|Bielorrusia|Bosnia|Bulgaria|Croacia|Dinamarca|Eslovaquia|Eslovenia|España|Estonia|Finlandia|Francia|Grecia|Hungría|Irlanda|Islandia|Italia|Kosovo|Letonia|Liechtenstein|Lituania|Luxemburgo|Malta|Moldavia|Mónaco|Montenegro|Noruega|Países Bajos|Polonia|Portugal|Reino Unido|República Checa|Rumanía|Rusia|San Marino|Serbia|Suecia|Suiza|Ucrania|Vaticano'.split('|'),
  'América del Norte': 'Antigua y Barbuda|Bahamas|Barbados|Belice|Canadá|Costa Rica|Cuba|Dominica|El Salvador|Estados Unidos|Granada|Guatemala|Haití|Honduras|Jamaica|México|Nicaragua|Panamá|República Dominicana|San Cristóbal y Nieves|Santa Lucía|San Vicente y las Granadinas|Trinidad y Tobago'.split('|'),
  'América del Sur': 'Argentina|Bolivia|Brasil|Chile|Colombia|Ecuador|Guyana|Paraguay|Perú|Surinam|Uruguay|Venezuela'.split('|'),
  'Oceanía': 'Australia|Fiyi|Kiribati|Micronesia|Nauru|Nueva Zelanda|Palaos|Papúa Nueva Guinea|Samoa|Tonga|Tuvalu|Vanuatu'.split('|'),
  'Antártida': ['Antártida'],
}
const normalizePlace = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^a-z0-9 ]/g, ' ').trim().replace(/\s+/g, ' ')
const COUNTRY_LOOKUP = new globalThis.Map(Object.entries(COUNTRY_CONTINENTS).flatMap(([continent, countries]) => countries.map(country => [normalizePlace(country), { country, continent }] as const)))
const COUNTRY_ALIASES: Record<string, string> = {
  'usa': 'Estados Unidos', 'united states': 'Estados Unidos', 'united states of america': 'Estados Unidos', 'eeuu': 'Estados Unidos', 'us': 'Estados Unidos',
  'uk': 'Reino Unido', 'united kingdom': 'Reino Unido', 'england': 'Reino Unido', 'great britain': 'Reino Unido',
  'south korea': 'Corea del Sur', 'north korea': 'Corea del Norte', 'south africa': 'Sudáfrica', 'new zealand': 'Nueva Zelanda',
  'the netherlands': 'Países Bajos', 'netherlands': 'Países Bajos', 'czech republic': 'República Checa', 'czechia': 'República Checa',
  'uae': 'Emiratos Árabes Unidos', 'united arab emirates': 'Emiratos Árabes Unidos', 'saudi arabia': 'Arabia Saudí', 'ivory coast': 'Costa de Marfil',
  'afghanistan': 'Afganistán', 'algeria': 'Argelia', 'angola': 'Angola', 'belarus': 'Bielorrusia', 'belgium': 'Bélgica', 'benin': 'Benín', 'bolivia': 'Bolivia', 'botswana': 'Botsuana',
  'brazil': 'Brasil', 'bulgaria': 'Bulgaria', 'burkina faso': 'Burkina Faso', 'cambodia': 'Camboya', 'cameroon': 'Camerún', 'canada': 'Canadá', 'cape verde': 'Cabo Verde',
  'chile': 'Chile', 'china': 'China', 'colombia': 'Colombia', 'congo': 'Congo', 'costa rica': 'Costa Rica', 'croatia': 'Croacia', 'cuba': 'Cuba', 'cyprus': 'Chipre',
  'denmark': 'Dinamarca', 'dominican republic': 'República Dominicana', 'ecuador': 'Ecuador', 'egypt': 'Egipto', 'estonia': 'Estonia', 'ethiopia': 'Etiopía', 'finland': 'Finlandia',
  'fiji': 'Fiyi', 'france': 'Francia', 'georgia': 'Georgia', 'germany': 'Alemania', 'ghana': 'Ghana', 'greece': 'Grecia', 'guatemala': 'Guatemala', 'haiti': 'Haití',
  'honduras': 'Honduras', 'hungary': 'Hungría', 'iceland': 'Islandia', 'india': 'India', 'indonesia': 'Indonesia', 'iran': 'Irán', 'iraq': 'Irak', 'ireland': 'Irlanda',
  'israel': 'Israel', 'italy': 'Italia', 'jamaica': 'Jamaica', 'japan': 'Japón', 'jordan': 'Jordania', 'kenya': 'Kenia', 'kuwait': 'Kuwait', 'latvia': 'Letonia',
  'lebanon': 'Líbano', 'libya': 'Libia', 'lithuania': 'Lituania', 'luxembourg': 'Luxemburgo', 'madagascar': 'Madagascar', 'malaysia': 'Malasia', 'maldives': 'Maldivas',
  'malta': 'Malta', 'mexico': 'México', 'mongolia': 'Mongolia', 'montenegro': 'Montenegro', 'morocco': 'Marruecos', 'nepal': 'Nepal', 'nicaragua': 'Nicaragua',
  'nigeria': 'Nigeria', 'norway': 'Noruega', 'pakistan': 'Pakistán', 'panama': 'Panamá', 'paraguay': 'Paraguay', 'peru': 'Perú', 'philippines': 'Filipinas', 'poland': 'Polonia',
  'portugal': 'Portugal', 'qatar': 'Catar', 'romania': 'Rumanía', 'russia': 'Rusia', 'senegal': 'Senegal', 'serbia': 'Serbia', 'singapore': 'Singapur', 'slovakia': 'Eslovaquia',
  'slovenia': 'Eslovenia', 'somalia': 'Somalia', 'spain': 'España', 'sri lanka': 'Sri Lanka', 'sudan': 'Sudán', 'sweden': 'Suecia', 'switzerland': 'Suiza', 'syria': 'Siria',
  'taiwan': 'Taiwán', 'tanzania': 'Tanzania', 'thailand': 'Tailandia', 'tunisia': 'Túnez', 'turkey': 'Turquía', 'uganda': 'Uganda', 'ukraine': 'Ucrania', 'uruguay': 'Uruguay',
  'venezuela': 'Venezuela', 'vietnam': 'Vietnam', 'zambia': 'Zambia', 'zimbabwe': 'Zimbabue',
}
const COUNTRY_FLAG_CODES: Record<string, string> = Object.fromEntries(`
Argelia:dz|Angola:ao|Benín:bj|Botsuana:bw|Burkina Faso:bf|Burundi:bi|Cabo Verde:cv|Camerún:cm|Chad:td|Comoras:km|Congo:cg|Egipto:eg|Eritrea:er|Esuatini:sz|Etiopía:et|Gabón:ga|Gambia:gm|Ghana:gh|Guinea:gn|Kenia:ke|Lesoto:ls|Liberia:lr|Libia:ly|Madagascar:mg|Malaui:mw|Mali:ml|Marruecos:ma|Mauricio:mu|Mauritania:mr|Mozambique:mz|Namibia:na|Níger:ne|Nigeria:ng|Ruanda:rw|Senegal:sn|Seychelles:sc|Sierra Leona:sl|Somalia:so|Sudáfrica:za|Sudán:sd|Tanzania:tz|Togo:tg|Túnez:tn|Uganda:ug|Zambia:zm|Zimbabue:zw|
Afganistán:af|Arabia Saudí:sa|Armenia:am|Azerbaiyán:az|Bangladés:bd|Baréin:bh|Birmania:mm|Brunéi:bn|Bután:bt|Camboya:kh|Catar:qa|China:cn|Chipre:cy|Corea del Norte:kp|Corea del Sur:kr|Emiratos Árabes Unidos:ae|Filipinas:ph|Georgia:ge|India:in|Indonesia:id|Irak:iq|Irán:ir|Israel:il|Japón:jp|Jordania:jo|Kazajistán:kz|Kirguistán:kg|Kuwait:kw|Laos:la|Líbano:lb|Malasia:my|Maldivas:mv|Mongolia:mn|Nepal:np|Omán:om|Pakistán:pk|Singapur:sg|Siria:sy|Sri Lanka:lk|Tailandia:th|Taiwán:tw|Tayikistán:tj|Timor Oriental:tl|Turkmenistán:tm|Uzbekistán:uz|Vietnam:vn|Yemen:ye|
Albania:al|Alemania:de|Andorra:ad|Austria:at|Bélgica:be|Bielorrusia:by|Bosnia:ba|Bulgaria:bg|Croacia:hr|Dinamarca:dk|Eslovaquia:sk|Eslovenia:si|España:es|Estonia:ee|Finlandia:fi|Francia:fr|Grecia:gr|Hungría:hu|Irlanda:ie|Islandia:is|Italia:it|Kosovo:xk|Letonia:lv|Liechtenstein:li|Lituania:lt|Luxemburgo:lu|Malta:mt|Moldavia:md|Mónaco:mc|Montenegro:me|Noruega:no|Países Bajos:nl|Polonia:pl|Portugal:pt|Reino Unido:gb|República Checa:cz|Rumanía:ro|Rusia:ru|San Marino:sm|Serbia:rs|Suecia:se|Suiza:ch|Ucrania:ua|Vaticano:va|
Antigua y Barbuda:ag|Bahamas:bs|Barbados:bb|Belice:bz|Canadá:ca|Costa Rica:cr|Cuba:cu|Dominica:dm|El Salvador:sv|Estados Unidos:us|Granada:gd|Guatemala:gt|Haití:ht|Honduras:hn|Jamaica:jm|México:mx|Nicaragua:ni|Panamá:pa|República Dominicana:do|San Cristóbal y Nieves:kn|Santa Lucía:lc|San Vicente y las Granadinas:vc|Trinidad y Tobago:tt|
Argentina:ar|Bolivia:bo|Brasil:br|Chile:cl|Colombia:co|Ecuador:ec|Guyana:gy|Paraguay:py|Perú:pe|Surinam:sr|Uruguay:uy|Venezuela:ve|
Australia:au|Fiyi:fj|Kiribati:ki|Micronesia:fm|Nauru:nr|Nueva Zelanda:nz|Palaos:pw|Papúa Nueva Guinea:pg|Samoa:ws|Tonga:to|Tuvalu:tv|Vanuatu:vu|Antártida:aq|Turquía:tr|Costa de Marfil:ci
`.trim().split('|').map(entry => {
  const separator = entry.lastIndexOf(':')
  return [normalizePlace(entry.slice(0, separator)), entry.slice(separator + 1)]
}))
function countryFlagCode(country: string): string | undefined {
  const normalized = normalizePlace(country)
  const canonical = COUNTRY_ALIASES[normalized] || country
  return COUNTRY_FLAG_CODES[normalizePlace(canonical)]
}
const COUNTRY_NAME_BY_FLAG_CODE = new globalThis.Map(Object.values(COUNTRY_CONTINENTS).flat().flatMap(country => {
  const code = countryFlagCode(country)
  return code ? [[code, country] as const] : []
}))
type CountryPosition = [number, number, ...number[]]
type CountryGeometry = { type: 'Polygon'; coordinates: CountryPosition[][] } | { type: 'MultiPolygon'; coordinates: CountryPosition[][][] }
type CountryBoundary = { name: string; code: string; bounds: [number, number, number, number]; polygons: CountryPosition[][][] }
type CountryGeoJson = { features?: Array<{ properties?: { name?: string; 'ISO3166-1-Alpha-2'?: string }; geometry?: CountryGeometry | null }> }
let countryBoundaryRequest: Promise<CountryBoundary[]> | undefined
function loadCountryBoundaries(): Promise<CountryBoundary[]> {
  if (!countryBoundaryRequest) {
    countryBoundaryRequest = fetch(`${import.meta.env.BASE_URL}data/countries.geojson`).then(async response => {
      if (!response.ok) throw new Error('No se pudieron cargar los límites de países.')
      const geojson = await response.json() as CountryGeoJson
      return (geojson.features ?? []).flatMap(feature => {
        const name = feature.properties?.name
        const iso = feature.properties?.['ISO3166-1-Alpha-2']?.toLowerCase()
        const code = iso && /^[a-z]{2}$/.test(iso) ? iso : name && countryFlagCode(name)
        const geometry = feature.geometry
        if (!code || !/^[a-z]{2}$/.test(code) || !name || !geometry) return []
        const polygons: CountryPosition[][][] = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
        const outerPoints = polygons.flatMap(polygon => polygon[0] ?? [])
        if (!outerPoints.length) return []
        const bounds = outerPoints.reduce<[number, number, number, number]>((current, position) => [Math.min(current[0], position[0]), Math.min(current[1], position[1]), Math.max(current[2], position[0]), Math.max(current[3], position[1])], [Infinity, Infinity, -Infinity, -Infinity])
        return [{ name, code, polygons, bounds }]
      })
    }).catch(error => { countryBoundaryRequest = undefined; throw error })
  }
  return countryBoundaryRequest
}
function pointInCountryRing(longitude: number, latitude: number, ring: CountryPosition[]): boolean {
  let inside = false
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [currentLongitude, currentLatitude] = ring[index]
    const [previousLongitude, previousLatitude] = ring[previous]
    const crossesLatitude = (currentLatitude > latitude) !== (previousLatitude > latitude)
    if (crossesLatitude && longitude < (previousLongitude - currentLongitude) * (latitude - currentLatitude) / (previousLatitude - currentLatitude) + currentLongitude) inside = !inside
  }
  return inside
}
function countryBoundaryAt(memory: Memory, boundaries: CountryBoundary[]): CountryBoundary | undefined {
  const latitude = memory.latitude
  const longitude = memory.longitude === null ? null : wrapLongitude(memory.longitude)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude === null || longitude === null) return undefined
  return boundaries.find(boundary => {
    const [west, south, east, north] = boundary.bounds
    if (longitude < west || longitude > east || latitude < south || latitude > north) return false
    return boundary.polygons.some(polygon => {
      const [outerRing, ...holes] = polygon
      return !!outerRing && pointInCountryRing(longitude, latitude, outerRing) && !holes.some(hole => pointInCountryRing(longitude, latitude, hole))
    })
  })
}
function countryForMemory(memory: Memory, boundaries: CountryBoundary[]): { country: string; code?: string } | undefined {
  const textCountry = countryFromMemory(memory)
  const textCode = textCountry ? countryFlagCode(textCountry) : undefined
  if (textCountry && textCode) return { country: COUNTRY_NAME_BY_FLAG_CODE.get(textCode) || textCountry, code: textCode }
  const boundary = countryBoundaryAt(memory, boundaries)
  if (boundary) return { country: COUNTRY_NAME_BY_FLAG_CODE.get(boundary.code) || boundary.name, code: boundary.code }
  return textCountry ? { country: textCountry } : undefined
}
function countryFromMemory(memory: Memory): string | undefined {
  const place = memory.locationName?.trim()
  if (!place) return undefined
  const parts = place.split(',').map(part => part.trim()).filter(Boolean)
  const candidate = parts[parts.length - 1] || place
  const normalized = normalizePlace(candidate)
  const canonical = COUNTRY_ALIASES[normalized] || candidate
  const lookup = COUNTRY_LOOKUP.get(normalizePlace(canonical))
  const code = countryFlagCode(canonical)
  return lookup?.country || (code ? canonical : COUNTRY_NAME_BY_FLAG_CODE.get(normalized)) || (parts.length > 1 ? candidate : undefined)
}
function continentFromMemory(memory: Memory): string | undefined {
  if (Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude) && memory.latitude !== null && memory.longitude !== null) {
    const lat = memory.latitude; const lon = memory.longitude
    if (lat < -60) return 'Antártida'
    if (lon >= -25 && lon < 45 && lat >= 34 && lat <= 72) return 'Europa'
    if (lon >= -20 && lon < 55 && lat >= -35 && lat < 37) return 'África'
    if (lon >= 45 && lon <= 180 && lat >= -12 && lat <= 80) return 'Asia'
    if ((lon >= 110 && lon <= 180 && lat < 0 && lat >= -50) || (lon < -130 && lat < 0)) return 'Oceanía'
    if (lon >= -82 && lon < -34 && lat < 13 && lat >= -56) return 'América del Sur'
    if (lon >= -170 && lon < -20 && lat >= 7 && lat <= 83) return 'América del Norte'
    if (lon >= -82 && lon < -34 && lat >= 13) return 'América del Norte'
  }
  const country = countryFromMemory(memory)
  return country ? COUNTRY_LOOKUP.get(normalizePlace(country))?.continent : undefined
}
function continentForMemory(memory: Memory, boundaries: CountryBoundary[]): string | undefined {
  const place = countryForMemory(memory, boundaries)
  const countryContinent = place ? COUNTRY_LOOKUP.get(normalizePlace(place.country))?.continent : undefined
  return countryContinent || continentFromMemory(memory)
}

type UnlockedAchievement = { title: string; artwork?: string; countryCode?: string }
function unlockedAchievementSnapshot(state: StoredState, boundaries: CountryBoundary[]): Map<string, UnlockedAchievement> {
  const unlocked = new globalThis.Map<string, UnlockedAchievement>()
  const add = (id: string, title: string, complete: boolean, artwork?: string, countryCode?: string) => { if (complete) unlocked.set(id, { title, artwork, countryCode }) }
  const completionIds = new Set(state.completions.map(completion => completion.challengeId))
  const standardChallenges = state.challenges.filter(challenge => challenge.category !== 'Retos Personalizados')
  const standardIds = new Set(standardChallenges.map(challenge => challenge.id))
  const standardCompleted = state.completions.filter(completion => standardIds.has(completion.challengeId)).length
  for (const target of [1, 5, 10, 25, 50, 100, CHALLENGE_TOTAL]) {
    const title = target === CHALLENGE_TOTAL ? 'Completa todos los retos' : target === 1 ? 'Primer reto' : `${target} retos`
    add(`retos:${target}`, title, standardCompleted >= target, 'challenge-milestone.png')
  }
  const nonCountryUnlocked: boolean[] = []
  for (const group of CHALLENGE_GROUPS) {
    const groupChallenges = state.challenges.filter(challenge => challenge.category === group.category)
    const count = groupChallenges.filter(challenge => completionIds.has(challenge.id)).length
    const goals = [1, 5, groupChallenges.length]
    for (const target of goals) {
      const title = target === groupChallenges.length ? `Todos: ${group.category}` : `${target} reto${target === 1 ? '' : 's'} de ${group.category}`
      const complete = count >= target
      add(`categoria:${group.category}:${target}`, title, complete, CATEGORY_ACHIEVEMENT_ART[group.category])
      nonCountryUnlocked.push(complete)
    }
  }
  const customCount = state.challenges.filter(challenge => challenge.category === 'Retos Personalizados').length
  for (const target of [1, 3, 5, 10]) {
    const title = target === 1 ? 'Crea tu primer reto' : `Crea ${target} retos personalizados`
    const complete = customCount >= target
    add(`personalizados:${target}`, title, complete, CATEGORY_ACHIEVEMENT_ART['Nosotros'])
    nonCountryUnlocked.push(complete)
  }
  const continents = new Set(state.memories.map(memory => continentForMemory(memory, boundaries)).filter((value): value is string => !!value))
  for (const continent of ACHIEVEMENT_CONTINENTS) {
    const complete = continents.has(continent)
    add(`continente:${continent}`, continent, complete, CONTINENT_ACHIEVEMENT_ART[continent])
    nonCountryUnlocked.push(complete)
  }
  const countries = new globalThis.Map<string, string>()
  for (const memory of state.memories) {
    const place = countryForMemory(memory, boundaries)
    if (place) countries.set(place.code || normalizePlace(place.country), place.country)
  }
  for (const [code, country] of countries) add(`pais:${code}`, country, true, 'country-frame.png', /^[a-z]{2}$/.test(code) ? code : countryFlagCode(country))
  const allStandard = [1, 5, 10, 25, 50, 100, CHALLENGE_TOTAL].every(target => standardCompleted >= target)
  add('general:coleccion', 'Colección completa', allStandard && nonCountryUnlocked.every(Boolean), 'grand-diamond.png')
  return unlocked
}

const ACHIEVEMENT_ASSET_BASE = `${import.meta.env.BASE_URL}images/achievements/`
const CATEGORY_ACHIEVEMENT_ART: Record<string, string> = {
  'Viajes y lugares': 'category-viajes.png',
  'Naturaleza y paisajes': 'category-naturaleza.png',
  'Animales': 'category-animales.png',
  'Ciudades, objetos y escenas': 'category-ciudades.png',
  'Técnicas y creatividad fotográfica': 'category-tecnicas.png',
  'Retos de color': 'category-color.png',
  'Nosotros': 'category-nosotros.png',
}
const CONTINENT_ACHIEVEMENT_ART: Record<string, string> = {
  'África': 'continent-africa.png', 'Asia': 'continent-asia.png', 'Europa': 'continent-europa.png',
  'América del Norte': 'continent-america-norte.png', 'América del Sur': 'continent-america-sur.png',
  'Oceanía': 'continent-oceania.png', 'Antártida': 'continent-antartida.png',
}
type AchievementData = { title: string; detail: string; current: number; target: number; tint: string; Icon: typeof Camera; artwork?: string; countryCode?: string; achievedAt?: string }
function dateAtMilestone(dates: Array<string | null | undefined>, target: number): string | undefined {
  if (target < 1) return undefined
  const ordered = dates.filter((date): date is string => !!date && Number.isFinite(new Date(date).getTime())).sort()
  return ordered.length >= target ? ordered[target - 1] : undefined
}
function achievementDateLabel(date?: string): string | undefined {
  if (!date) return undefined
  const parsed = new Date(date)
  return Number.isFinite(parsed.getTime()) ? parsed.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : undefined
}
function AchievementCard({ achievement }: { achievement: AchievementData }) {
  const { title, detail, current, target, tint } = achievement
  const unlocked = current >= target
  const progress = Math.min(100, Math.round(current / target * 100))
  return <article className={`achievement-badge-card ${unlocked ? 'unlocked' : 'locked'}`} style={{'--badge-tint':tint} as CSSProperties}>
    <div className={`achievement-badge-art ${achievement.countryCode ? 'has-country-flag' : ''}`} role="img" aria-label={`Medalla ${title}${unlocked ? ', desbloqueada' : ', pendiente'}`}>
      <div className="achievement-medal-stage">
        {achievement.countryCode && <div className="achievement-country-flag"><img src={`https://hatscripts.github.io/circle-flags/flags/${achievement.countryCode}.svg`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; const fallback = event.currentTarget.nextElementSibling; if (fallback instanceof HTMLElement) fallback.hidden = false }} /><span className="achievement-country-flag-fallback" hidden>🌐</span></div>}
        {achievement.artwork ? <img className="achievement-medal-image" src={`${ACHIEVEMENT_ASSET_BASE}${achievement.artwork}`} alt="" loading="lazy" decoding="async" /> : <span><Medal size={34} strokeWidth={1.7}/></span>}
      </div>
    </div>
    <div className="achievement-badge-copy"><div className="achievement-badge-status">{unlocked ? 'DESBLOQUEADA' : `${current} / ${target}`}</div><h3>{title}</h3><p>{detail}</p>{unlocked && <small className="achievement-badge-date">{achievementDateLabel(achievement.achievedAt) ? `Conseguido el ${achievementDateLabel(achievement.achievedAt)}` : 'Fecha no disponible'}</small>}<div className="achievement-badge-track"><i style={{width:`${progress}%`}}/></div></div>
  </article>
}

function AchievementGroup({ title, detail, Icon, achievements }: { title: string; detail: string; Icon: typeof Camera; achievements: AchievementData[] }) {
  const unlocked = achievements.filter(achievement => achievement.current >= achievement.target).length
  const completed = achievements.length > 0 && unlocked === achievements.length
  return <section className="achievement-group"><header><span><Icon size={20}/></span><div className="achievement-group-title"><h2>{title}</h2><p>{detail}</p></div><span className={`achievement-group-count ${completed?'completed':''}`}>{unlocked}/{achievements.length}{completed&&<Check size={15}/>}</span></header><div className="achievement-badge-grid">{achievements.map((achievement, index) => <AchievementCard key={`${title}-${achievement.title}-${index}`} achievement={achievement}/>)}</div></section>
}

function AchievementsScreen({ state, onBack }: { state: StoredState; onBack: () => void }) {
  const [countryBoundaries, setCountryBoundaries] = useState<CountryBoundary[]>([])
  useEffect(() => {
    if (!state.memories.some(memory => Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude))) return
    let active = true
    void loadCountryBoundaries().then(boundaries => { if (active) setCountryBoundaries(boundaries) }).catch(() => undefined)
    return () => { active = false }
  }, [state.memories])
  const completionByChallenge = new globalThis.Map(state.completions.map(completion => [completion.challengeId, completion]))
  const standardChallenges = state.challenges.filter(challenge => challenge.category !== 'Retos Personalizados')
  const standardChallengeIds = new Set(standardChallenges.map(challenge => challenge.id))
  const standardCompletions = state.completions.filter(completion => standardChallengeIds.has(completion.challengeId))
  const standardCompleted = standardCompletions.length
  const retosAchievements = [1, 5, 10, 25, 50, 100, CHALLENGE_TOTAL].map(target => ({ title: target === CHALLENGE_TOTAL ? 'Completa todos los retos' : target === 1 ? 'Primer reto' : `${target} retos`, detail: target === CHALLENGE_TOTAL ? 'Completa los 150 retos principales.' : `Completa ${target === 1 ? 'tu primer reto' : `${target} retos principales`}.`, current: standardCompleted, target, tint: '#4d91d9', Icon: Camera, artwork: 'challenge-milestone.png', achievedAt: dateAtMilestone(standardCompletions.map(completion => completion.completedAt), target) }))
  const categoryAchievements = CHALLENGE_GROUPS.flatMap(group => {
    const categoryChallenges = state.challenges.filter(challenge => challenge.category === group.category)
    const categoryIds = new Set(categoryChallenges.map(challenge => challenge.id))
    const categoryCompletions = state.completions.filter(completion => categoryIds.has(completion.challengeId))
    const count = categoryCompletions.length
    const allInCategory = categoryChallenges.length
    return [
      { title: '1 reto', detail: `Completa un reto de ${group.category}.`, current: count, target: 1, tint: '#48a7a5', Icon: Compass, artwork: CATEGORY_ACHIEVEMENT_ART[group.category], achievedAt: dateAtMilestone(categoryCompletions.map(completion => completion.completedAt), 1) },
      { title: '5 retos', detail: `Completa cinco retos de ${group.category}.`, current: count, target: 5, tint: '#48a7a5', Icon: Compass, artwork: CATEGORY_ACHIEVEMENT_ART[group.category], achievedAt: dateAtMilestone(categoryCompletions.map(completion => completion.completedAt), 5) },
      { title: 'Completa todos', detail: `Completa los ${allInCategory} retos de ${group.category}.`, current: count, target: allInCategory, tint: '#48a7a5', Icon: Compass, artwork: CATEGORY_ACHIEVEMENT_ART[group.category], achievedAt: dateAtMilestone(categoryCompletions.map(completion => completion.completedAt), allInCategory) },
    ]
  })
  const customChallenges = state.challenges.filter(challenge => challenge.category === 'Retos Personalizados')
  const customCount = customChallenges.length
  const customDates = customChallenges.map(challenge => challenge.createdAt || completionByChallenge.get(challenge.id)?.completedAt)
  const customAchievements = [1, 3, 5, 10].map(target => ({ title: target === 1 ? 'Crea tu primer reto' : target === 10 ? 'Crea 10 retos personalizados' : `Crea ${target} retos personalizados`, detail: `Añade ${target === 1 ? 'un reto propio' : `${target} retos a tu categoría personalizada`}.`, current: customCount, target, tint: '#a27ade', Icon: UserRound, artwork: CATEGORY_ACHIEVEMENT_ART['Nosotros'], achievedAt: dateAtMilestone(customDates, target) }))
  const continentDateByName = new globalThis.Map<string, string>()
  for (const memory of state.memories) {
    const continent = continentForMemory(memory, countryBoundaries)
    const date = memory.capturedAt || memory.createdAt
    if (continent && (!continentDateByName.has(continent) || date < continentDateByName.get(continent)!)) continentDateByName.set(continent, date)
  }
  const continentAchievements = ACHIEVEMENT_CONTINENTS.map(continent => ({ title: continent, detail: `Sube una foto en ${continent}.`, current: continentDateByName.has(continent) ? 1 : 0, target: 1, tint: '#48a7a5', Icon: MapPin, artwork: CONTINENT_ACHIEVEMENT_ART[continent], achievedAt: continentDateByName.get(continent) }))
  const countryByKey = new globalThis.Map<string, { country: string; code?: string; date: string }>()
  for (const memory of state.memories) {
    const place = countryForMemory(memory, countryBoundaries)
    if (place) {
      const key = place.code || `name:${normalizePlace(place.country)}`
      const date = memory.capturedAt || memory.createdAt
      const existing = countryByKey.get(key)
      if (!existing || date < existing.date) countryByKey.set(key, { ...place, date })
    }
  }
  const countries = [...countryByKey.values()].sort((a,b)=>a.country.localeCompare(b.country,'es'))
  const countryAchievements = countries.map(({ country, code, date }) => ({ title: country, detail: 'Primera fotografía guardada en este país.', current: 1, target: 1, tint: '#e5a84e', Icon: MapPin, artwork: 'country-frame.png', countryCode: code || countryFlagCode(country), achievedAt: date }))
  const nonCountryAchievements = [...retosAchievements, ...categoryAchievements, ...customAchievements, ...continentAchievements]
  const allNonCountryUnlocked = nonCountryAchievements.every(achievement => achievement.current >= achievement.target)
  const allGeneralDatesKnown = nonCountryAchievements.every(achievement => !!achievementDateLabel(achievement.achievedAt))
  const generalDate = allNonCountryUnlocked && allGeneralDatesKnown ? [...nonCountryAchievements.map(achievement => achievement.achievedAt!).sort()].at(-1) : undefined
  const generalAchievement: AchievementData[] = [{title:'Colección completa',detail:'Consigue todos los hitos, excepto los de países.',current:allNonCountryUnlocked?1:0,target:1,tint:'#e2ad4d',Icon:Medal,artwork:'grand-diamond.png',achievedAt:generalDate}]
  return <div className="achievements-screen"><header className="page-header achievements-page-header"><div><p className="page-eyebrow">COLECCIÓN DE LOGROS</p><h1>Hitos</h1></div><button type="button" className="achievement-back-button" onClick={onBack}><ChevronLeft size={18}/><span>Retos</span></button></header>
    <div className="achievements-intro"><span><Medal size={28}/></span><div><strong>Tus fotos cuentan historias</strong><p>Completa objetivos y descubre nuevos lugares a través de tus recuerdos.</p></div></div>
    <AchievementGroup title="Hito general" detail="El objetivo más completo de tu colección." Icon={Medal} achievements={generalAchievement}/>
    <AchievementGroup title="Retos" detail="Los 150 retos principales de ChispiLog." Icon={Camera} achievements={retosAchievements}/>
    <AchievementGroup title="Categorías" detail="Completa retos en cada categoría." Icon={Compass} achievements={categoryAchievements}/>
    <AchievementGroup title="Retos personalizados" detail="Crea tus propios objetivos fotográficos." Icon={UserRound} achievements={customAchievements}/>
    <AchievementGroup title="Continentes" detail="Una medalla por cada continente fotografiado." Icon={Globe2} achievements={continentAchievements}/>
    <AchievementGroup title="Países" detail="Cada país con una foto recibe su propia medalla." Icon={MapPin} achievements={countryAchievements.length ? countryAchievements : [{title:'Tu primer país',detail:'Añade el país en la ubicación de una foto.',current:0,target:1,tint:'#e5a84e',Icon:MapPin,artwork:'country-frame.png'}]}/>
  </div>
}

function LearnScreen() {
  const [panel, setPanel] = useState<'home' | 'courses' | 'videos' | 'files' | 'photos'>('home')
  const examplePosts = [
    'https://www.instagram.com/p/C3h_jjTi5r6/',
    'https://www.instagram.com/p/DTFvDTlCcO6/?img_index=6',
    'https://www.instagram.com/p/DZkoHvSMak7/',
    'https://www.instagram.com/p/DfPzVY_gT16/?img_index=1',
    'https://www.instagram.com/p/DCcAGIQgK24/?img_index=1',
    'https://www.instagram.com/p/DO1AyL4jDcF/?img_index=1',
    'https://www.instagram.com/p/DKJ61GSI-Nu/?img_index=1',
    'https://www.instagram.com/p/DcjVwBJFopU/?img_index=1',
    'https://www.instagram.com/p/DSHiBSSDG5s/?img_index=1',
    'https://www.instagram.com/p/Da-DhAXDrg_/?img_index=1',
    'https://www.instagram.com/p/DSwymR1EwFZ/?img_index=1',
    'https://www.instagram.com/p/DK9Oz5GIwRc/?img_index=1',
  ]
  useEffect(() => {
    const processEmbeds = () => (window as Window & { instgrm?: { Embeds?: { process: () => void } } }).instgrm?.Embeds?.process()
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://www.instagram.com/embed.js"]')
    if (existing) {
      if ((window as Window & { instgrm?: { Embeds?: { process: () => void } } }).instgrm?.Embeds) processEmbeds()
      else existing.addEventListener('load', processEmbeds, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://www.instagram.com/embed.js'
    script.async = true
    script.onload = processEmbeds
    document.body.appendChild(script)
  }, [panel])
  const sections = [
    { title: 'Cursos', detail: 'Aprende a sacar más de tu cámara', Icon: GraduationCap, panel: 'courses' as const },
    { title: 'Vídeos', detail: 'Guías para inspirarte', Icon: Film, panel: 'videos' as const },
    { title: 'Archivos', detail: 'Guías y material descargable', Icon: FolderOpen, panel: 'files' as const },
    { title: 'Fotos', detail: 'Ideas de la comunidad', Icon: Images, panel: 'photos' as const },
  ]
  const panelTitle = { home: 'Aprende', courses: 'Cursos', videos: 'Vídeos', files: 'Archivos', photos: 'Fotos' }[panel]
  return <div className="learn-screen">
    <header className="page-header learn-page-header"><div><h1>{panelTitle}</h1></div>{panel !== 'home' && <button type="button" className="learn-back-button" onClick={() => setPanel('home')}><ChevronLeft size={17}/> Aprende</button>}</header>
    {panel === 'home' && <section className="learn-video-section" aria-labelledby="learn-camera-title"><h2 id="learn-camera-title">Sobre tu cámara</h2><div className="learn-video-embed"><iframe src="https://www.instagram.com/p/CuLcoiQui5J/embed/" title="Vídeo de Instagram sobre la cámara" loading="lazy" allowFullScreen /></div></section>}
    {panel === 'home' && <div className="learn-grid" aria-label="Recursos de aprendizaje">
      {sections.map(({ title, detail, Icon, panel: destination }, index) => <button className={`learn-tile learn-tile-${index + 1}`} type="button" key={title} onClick={() => setPanel(destination)}><span className="learn-tile-icon" aria-hidden="true"><Icon size={23} strokeWidth={1.8}/></span><Icon className="learn-tile-art" size={72} strokeWidth={1.1} aria-hidden="true"/><strong>{title}</strong><small>{detail}</small><ChevronRight className="learn-tile-arrow" size={17}/></button>)}
    </div>}
    {(panel === 'courses' || panel === 'videos') && <section className="learn-empty-state"><span>{panel === 'courses' ? <GraduationCap size={24}/> : <Film size={24}/>}</span><strong>Próximamente</strong><p>{panel === 'courses' ? 'Todavía no hay cursos disponibles.' : 'Todavía no hay más vídeos.'}</p></section>}
    {panel === 'files' && <section className="learn-resource-list" aria-label="Archivos disponibles"><p>Guías y recursos para aprender fotografía.</p><a href={`${import.meta.env.BASE_URL}learn/Fotografia-desde-cero-Kike-Arnaiz.pdf`} target="_blank" rel="noreferrer"><span className="learn-file-icon"><FolderOpen size={19}/></span><span><strong>Fotografía desde cero</strong><small>PDF · Kike Arnaiz</small></span><ChevronRight size={18}/></a></section>}
    {panel === 'photos' && <section className="learn-examples-section" aria-labelledby="learn-examples-title"><p>Inspiración fotográfica de la comunidad.</p><div className="learn-examples-list">{examplePosts.map((url) => <blockquote className="instagram-media learn-instagram-post" key={url} data-instgrm-permalink={url} data-instgrm-version="14"><a href={url} target="_blank" rel="noreferrer">Ver publicación en Instagram</a></blockquote>)}</div></section>}
  </div>
}

function CategoryPicker({ categories, selected, onSelect, onClose }: { categories: string[]; selected: string; onSelect: (category: string) => void; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  return <div className="dialog-backdrop category-picker-backdrop" role="presentation" onClick={onClose}><section className="category-picker" role="dialog" aria-modal="true" aria-labelledby="category-picker-title" onClick={(event) => event.stopPropagation()}><div className="sheet-grabber"/><button type="button" className="detail-close category-picker-close" aria-label="Cerrar filtros" onClick={onClose}><X size={19}/></button><h2 id="category-picker-title">Filtrar retos</h2><p>Elige una categoría para ver sus retos.</p><div className="category-picker-options">{categories.map((category) => <button type="button" key={category} aria-pressed={selected === category} className={selected === category ? 'selected' : ''} onClick={() => onSelect(category)}>{category}{selected === category && <Check size={17}/>}</button>)}</div></section></div>
}

function localDateInput(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function transformPhoto(file: File, rotation: number, square: boolean): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight))
    const sourceWidth = Math.max(1, Math.round(image.naturalWidth * scale))
    const sourceHeight = Math.max(1, Math.round(image.naturalHeight * scale))
    const swap = Math.abs(rotation % 180) === 90
    const rotatedWidth = swap ? sourceHeight : sourceWidth
    const rotatedHeight = swap ? sourceWidth : sourceHeight
    const side = Math.min(rotatedWidth, rotatedHeight)
    const canvas = document.createElement('canvas')
    canvas.width = square ? side : rotatedWidth
    canvas.height = square ? side : rotatedHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No se pudo preparar la fotografía.')
    context.translate(canvas.width / 2, canvas.height / 2)
    context.rotate(rotation * Math.PI / 180)
    context.drawImage(image, -sourceWidth / 2, -sourceHeight / 2, sourceWidth, sourceHeight)
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo procesar la foto. Prueba con otra imagen.')), 'image/jpeg', .88))
  } catch {
    throw new Error('El móvil no pudo leer esta imagen. Prueba con una foto JPEG o PNG.')
  } finally { URL.revokeObjectURL(url) }
}

function AddMemoryScreen({ state, onSaved }: { state: StoredState; onSaved: (memory: Memory) => void }) {
  const [file, setFile] = useState<File>()
  const [cameraMode, setCameraMode] = useState(false)
  const pickerRef = useRef<HTMLInputElement>(null)
  const [rotation,setRotation]=useState(0);const [squareCrop,setSquareCrop]=useState(false)
  const [preview, setPreview] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(localDateInput)
  const [location, setLocation] = useState('')
  const [coords, setCoords] = useState<{latitude:number;longitude:number}>()
  const [gpsStatus, setGpsStatus] = useState<'idle'|'reading'|'found'|'missing'>('idle')
  const [manualLatitude, setManualLatitude] = useState('')
  const [manualLongitude, setManualLongitude] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [collectionIds, setCollectionIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  const chooseFile = async (selected?: File) => {
    if (!selected) return
    setFile(selected); setError(''); setManualLatitude(''); setManualLongitude(''); setCoords(undefined); setGpsStatus('reading')
    try {
      const gps = await exifr.gps(selected)
      if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
        setCoords({ latitude: gps.latitude, longitude: gps.longitude }); setGpsStatus('found')
      } else setGpsStatus('missing')
    } catch { setGpsStatus('missing') }
  }
  useEffect(() => { if (!file) { setPreview(''); return } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url) }, [file])
  const save = async () => {
    if (!file) { setError('Elige una fotografía para continuar.'); return }
    setBusy(true); setError('')
    try {
      const challenge = state.challenges.find((item) => item.id === challengeId) ?? null
      if (!!manualLatitude.trim() !== !!manualLongitude.trim()) throw new Error('Escribe la latitud y la longitud para ubicar el recuerdo.')
      const latitude = manualLatitude.trim() ? Number(manualLatitude.replace(',', '.')) : coords?.latitude ?? null
      const longitude = manualLongitude.trim() ? Number(manualLongitude.replace(',', '.')) : coords?.longitude ?? null
      if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) throw new Error('La latitud debe estar entre −90 y 90.')
      if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) throw new Error('La longitud debe estar entre −180 y 180.')
      const photo = await transformPhoto(file,rotation,squareCrop)
      const memory = await saveMemoryWithPhoto({ title, description, capturedAt: date ? new Date(`${date}T12:00:00`).toISOString() : null, locationName: location, latitude, longitude, challenge, collectionIds }, file, photo)
      onSaved(memory)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo guardar el recuerdo.') } finally { setBusy(false) }
  }
  const useCurrentLocation = () => {
    setError('')
    if (!navigator.geolocation) { setError('Este navegador no permite usar la ubicación. Puedes introducir las coordenadas manualmente.'); return }
    if (!window.isSecureContext) { setError('El GPS requiere una conexión segura (HTTPS). Puedes introducir las coordenadas manualmente.'); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(position => {
      setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setLocating(false)
    }, reason => {
      setError(reason.code === 1 ? 'No se autorizó la ubicación. Puedes introducir las coordenadas o guardar el recuerdo sin ella.' : 'No se pudo obtener la ubicación. Comprueba el GPS o introduce las coordenadas manualmente.')
      setLocating(false)
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 })
  }
  return <div className="form-screen"><header className="page-header"><div><h1>{file ? 'Detalles' : 'Añadir recuerdo'}</h1></div></header>
    {!file ? <section className="photo-selection">
      <div className="source-switch" role="tablist" aria-label="Origen de la foto"><button type="button" role="tab" aria-selected={!cameraMode} className={!cameraMode?'selected':''} onClick={()=>setCameraMode(false)}>Galería</button><button type="button" role="tab" aria-selected={cameraMode} className={cameraMode?'selected':''} onClick={()=>setCameraMode(true)}>Cámara</button></div>
      <input ref={pickerRef} className="visually-hidden" type="file" accept="image/*" capture={cameraMode?'environment':undefined} onChange={event=>{const selected=event.currentTarget.files?.[0];event.currentTarget.value='';void chooseFile(selected)}}/>
      <button className="photo-picker" type="button" onClick={()=>pickerRef.current?.click()}><Camera size={24}/><strong>{cameraMode?'Abrir cámara':'Elegir fotografía'}</strong><span>{cameraMode?'Haz una foto para este recuerdo':'Selecciona una foto de tu móvil'}</span></button>
      {error&&<p className="detail-error" role="alert">{error}</p>}
    </section> : <>
      <div className="photo-edit-tools"><button type="button" onClick={()=>setRotation(value=>(value+90)%360)}>Girar</button><button type="button" className={squareCrop?'selected':''} onClick={()=>setSquareCrop(value=>!value)}>{squareCrop?'Recorte cuadrado':'Recortar'}</button><button type="button" onClick={()=>pickerRef.current?.click()}>Cambiar foto</button><input ref={pickerRef} className="visually-hidden" type="file" accept="image/*" onChange={event=>{const selected=event.currentTarget.files?.[0];event.currentTarget.value='';void chooseFile(selected)}}/></div>
      <div className="add-preview-button"><img style={{transform:`rotate(${rotation}deg)`,objectFit:squareCrop?'cover':'contain'}} src={preview} alt="Vista previa de la fotografía"/></div>
      <label className="field-label">Título<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Un recuerdo especial" maxLength={100}/></label>
      <label className="field-label">Descripción<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="¿Qué quieres recordar?" rows={3}/></label>
      <div className="field-row"><label className="field-label">Fecha<input type="date" value={date} onChange={(e) => setDate(e.target.value)}/></label><label className="field-label">Ubicación<input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Opcional"/></label></div>
      <section className="location-picker-section"><div className="location-picker-heading"><MapPin size={18}/><div><strong>{gpsStatus==='reading'?'Leyendo ubicación de la foto…':gpsStatus==='found'?'Ubicación de la foto detectada':coords?'Chincheta colocada':'Elige dónde se tomó'}</strong><span>{gpsStatus==='found'?'Hemos usado las coordenadas GPS guardadas en la foto. Puedes mover el mapa para corregirlas.':'Arrastra y amplía el mapa; toca el lugar para poner la chincheta roja.'}</span></div></div><OpenStreetMapView places={[]} initialCoords={coords} selectedKey={coords?'picked':undefined} onSelect={()=>undefined} onMapPick={(point)=>{setCoords(point);setManualLatitude('');setManualLongitude('');setGpsStatus('missing')}}/>{coords&&<small className="picked-coordinate">{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</small>}</section>
      <button type="button" className="location-button" disabled={locating} onClick={useCurrentLocation}><MapPin size={17}/>{locating?'Buscando ubicación…':coords?'Ubicación actual añadida':'Usar ubicación actual (opcional)'}</button>
      <details className="manual-coordinates"><summary>Introducir coordenadas manuales</summary><div className="field-row"><label className="field-label">Latitud<input inputMode="decimal" value={manualLatitude} onChange={(event)=>setManualLatitude(event.target.value)} placeholder="36,75" /></label><label className="field-label">Longitud<input inputMode="decimal" value={manualLongitude} onChange={(event)=>setManualLongitude(event.target.value)} placeholder="−2,13" /></label></div><p>Se guardan solo en este dispositivo.</p></details>
      <label className="field-label">Vincular a reto<select value={challengeId} onChange={(e) => setChallengeId(e.target.value)}><option value="">Recuerdo libre</option>{state.challenges.filter(c => !state.completions.some(x => x.challengeId === c.id)).map(c => <option value={c.id} key={c.id}>{String(c.number).padStart(2,'0')} · {c.title}</option>)}</select></label>
      {state.collections.length > 0 && <fieldset className="collection-field"><legend>Añadir a colecciones</legend>{state.collections.map(c => <label key={c.id}><input type="checkbox" checked={collectionIds.includes(c.id)} onChange={e => setCollectionIds(ids => e.target.checked ? [...ids,c.id] : ids.filter(id => id !== c.id))}/>{c.name}</label>)}</fieldset>}
      {error && <p className="detail-error" role="alert">{error}</p>}<button type="button" className="complete-challenge-button" disabled={busy} onClick={() => void save()}><Camera size={19}/>{busy ? 'Guardando…' : 'Guardar recuerdo'}</button>
    </>}
  </div>
}

function AlbumPolaroid({ memory, onOpen, challengeTitle }: { memory: Memory; onOpen: (memory: Memory) => void; challengeTitle?: string }) {
  return <button type="button" onClick={()=>onOpen(memory)}><PhotoMemory memory={memory} label={memory.title||'Recuerdo'}/><span className="album-polaroid-caption">{memory.title||'Recuerdo'}</span><small className="album-polaroid-date">{new Date(memory.capturedAt||memory.createdAt).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}</small>{challengeTitle&&<small className="album-polaroid-challenge">Reto · {challengeTitle}</small>}</button>
}

function AlbumMemoryGrid({ memories, onOpen, grouped, challengeTitles }: { memories: Memory[]; onOpen: (memory: Memory) => void; grouped: boolean; challengeTitles: Map<string, string> }) {
  if (!grouped) return <div className="album-grid">{memories.map(memory=><AlbumPolaroid key={memory.id} memory={memory} onOpen={onOpen} challengeTitle={challengeTitles.get(memory.id)}/>)}</div>
  const groups=new globalThis.Map<string,Memory[]>()
  memories.forEach(memory=>{const year=(memory.capturedAt||memory.createdAt).slice(0,4);groups.set(year,[...(groups.get(year)||[]),memory])})
  return <div className="album-year-groups">{[...groups].map(([group,members])=><section key={group}><h2>{group}<small>{members.length} {members.length===1?'recuerdo':'recuerdos'}</small></h2><div className="album-grid">{members.map(memory=><AlbumPolaroid key={memory.id} memory={memory} onOpen={onOpen} challengeTitle={challengeTitles.get(memory.id)}/>)}</div></section>)}</div>
}

function localDateKey(value: string): string {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function AlbumCalendar({ memories, onOpen }: { memories: Memory[]; onOpen: (memory: Memory) => void }) {
  const chronological = [...memories].sort((a, b) => (b.capturedAt || b.createdAt).localeCompare(a.capturedAt || a.createdAt))
  const initialDate = chronological[0] ? new Date(chronological[0].capturedAt || chronological[0].createdAt) : new Date()
  const [month, setMonth] = useState(() => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1))
  const [selectedDay, setSelectedDay] = useState(() => localDateKey(initialDate.toISOString()))
  const memoriesByDay = new globalThis.Map<string, Memory[]>()
  chronological.forEach((memory) => {
    const key = localDateKey(memory.capturedAt || memory.createdAt)
    memoriesByDay.set(key, [...(memoriesByDay.get(key) || []), memory])
  })
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const firstWeekday = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7
  const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(month)
  const selectedMemories = memoriesByDay.get(selectedDay) || []
  const goToMonth = (offset: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(next)
    setSelectedDay(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`)
  }

  return <section className="calendar-view" aria-label="Calendario de recuerdos">
    <div className="calendar-widget">
      <div className="calendar-month"><button type="button" aria-label="Mes anterior" onClick={() => goToMonth(-1)}>‹</button><strong>{monthLabel}</strong><button type="button" aria-label="Mes siguiente" onClick={() => goToMonth(1)}>›</button></div>
      <div className="calendar-days" role="grid" aria-label={monthLabel}>
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day, index) => <span className="calendar-weekday" role="columnheader" key={`${day}-${index}`}>{day}</span>)}
        {Array.from({ length: firstWeekday }, (_, index) => <span className="calendar-blank" role="gridcell" key={`blank-${index}`} />)}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1
          const dateKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const hasMemories = memoriesByDay.has(dateKey)
          return <button type="button" role="gridcell" key={dateKey} className={`${hasMemories ? 'has-memory' : ''} ${selectedDay === dateKey ? 'selected' : ''}`} aria-label={`${day} de ${monthLabel}${hasMemories ? `, ${memoriesByDay.get(dateKey)?.length} recuerdos` : ''}`} aria-selected={selectedDay === dateKey} onClick={() => setSelectedDay(dateKey)}>{day}{hasMemories && <i aria-hidden="true" />}</button>
        })}
      </div>
    </div>
    <div className="calendar-day-results"><h2>{new Date(`${selectedDay}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      {selectedMemories.length ? selectedMemories.map((memory) => <button type="button" key={memory.id} onClick={() => onOpen(memory)}><PhotoMemory memory={memory} label={memory.title || 'Recuerdo'} /><span>{memory.title || 'Recuerdo'}</span><ChevronRight size={17} /></button>) : <p>No hay recuerdos guardados ese día.</p>}
    </div>
  </section>
}

function AlbumScreen({ state, onOpen, onCreateCollection, onBackupRefresh, onAdd, focusCollections, onCollectionFocusHandled }: { state: StoredState; onOpen: (memory: Memory) => void; onCreateCollection: () => void; onBackupRefresh: () => Promise<void>; onAdd: () => void; focusCollections: boolean; onCollectionFocusHandled: () => void }) {
  const [mode, setMode] = useState<'all' | 'favorites' | 'challenges' | 'years' | 'calendar' | 'collections'>('all')
  const [selectedCollectionId,setSelectedCollectionId]=useState('')
  const [backupBusy,setBackupBusy]=useState(false);const [backupMessage,setBackupMessage]=useState('');const backupInput=useRef<HTMLInputElement>(null)
  useEffect(() => { if (focusCollections) { setMode('collections'); setSelectedCollectionId(''); onCollectionFocusHandled() } }, [focusCollections, onCollectionFocusHandled])
  let memories = [...state.memories].sort((a,b) => (b.capturedAt || b.createdAt).localeCompare(a.capturedAt || a.createdAt))
  const challengeTitles = new globalThis.Map(state.completions.map(completion => [completion.memoryId, state.challenges.find(challenge => challenge.id === completion.challengeId)?.title || '']))
  if (mode === 'favorites') memories = memories.filter(m => m.favorite)
  if (mode === 'challenges') memories = memories.filter(memory => state.completions.some(completion => completion.memoryId === memory.id))
  if (mode === 'collections' && selectedCollectionId) memories = memories.filter(m => state.collectionMemories.some(link => link.collectionId===selectedCollectionId && link.memoryId===m.id))
  return <div className="album-screen"><header className="page-header"><div><p className="page-eyebrow">TUS FOTOGRAFÍAS</p><h1>Álbum</h1></div><div className="album-header-actions"><button className={`album-calendar-button ${mode==='calendar'?'selected':''}`} type="button" aria-label="Abrir calendario" title="Calendario" onClick={()=>setMode(current=>current==='calendar'?'all':'calendar')}><CalendarDays size={19}/></button><button className="album-add-button" type="button" onClick={onAdd}><Camera size={18}/> Añadir</button></div></header>
    <details className="backup-section"><summary><MoreHorizontal size={17}/> Copias de seguridad</summary><div className="backup-toolbar"><button type="button" disabled={backupBusy} onClick={async()=>{setBackupBusy(true);setBackupMessage('');try{downloadBackup(await exportBackup());setBackupMessage('Copia preparada para guardar o compartir.')}catch{setBackupMessage('No se pudo crear la copia.')}finally{setBackupBusy(false)}}}><Download size={17}/>Exportar copia</button><button type="button" disabled={backupBusy} onClick={()=>backupInput.current?.click()}><Upload size={17}/>Importar copia</button><input ref={backupInput} className="visually-hidden" type="file" accept=".zip,.frame.zip,application/zip" onChange={async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!window.confirm('La copia sustituirá los recuerdos de este dispositivo. ¿Continuar?'))return;setBackupBusy(true);setBackupMessage('');try{const result=await importBackup(file);await onBackupRefresh();setBackupMessage(`Copia restaurada: ${result.memories} recuerdos.`)}catch(reason){setBackupMessage(reason instanceof Error?reason.message:'No se pudo restaurar la copia.')}finally{setBackupBusy(false)}}}/></div>{backupMessage&&<p className="backup-message" role="status">{backupMessage}</p>}</details>
    {mode === 'calendar' ? <div className="calendar-screen"><div className="calendar-screen-heading"><button type="button" onClick={()=>setMode('all')}><ChevronRight size={17}/> Álbum</button><h2>Calendario</h2></div><AlbumCalendar memories={state.memories} onOpen={onOpen}/></div> : <>
      <div className="album-tabs"><button className={mode==='all'?'selected':''} onClick={()=>setMode('all')}>Galería</button><button className={mode==='challenges'?'selected':''} onClick={()=>setMode('challenges')}>Retos</button><button className={mode==='years'?'selected':''} onClick={()=>setMode('years')}>Por años</button><button className={mode==='favorites'?'selected':''} onClick={()=>setMode('favorites')}>Favoritas</button><button className={mode==='collections'?'selected':''} onClick={()=>setMode('collections')}>Colecciones</button></div>
      {mode === 'collections' ? selectedCollectionId ? <><div className="collection-heading"><button type="button" onClick={()=>setSelectedCollectionId('')}>&lsaquo; Colecciones</button><h2>{state.collections.find(c=>c.id===selectedCollectionId)?.name}</h2></div>{memories.length ? <AlbumMemoryGrid memories={memories} onOpen={onOpen} grouped={false} challengeTitles={challengeTitles}/> : <p className="album-empty">Todavía no hay fotos en esta colección.</p>}</> : <><div className="collection-heading"><h2>Mis colecciones</h2><button onClick={onCreateCollection} type="button">Crear colección</button></div>{state.collections.length ? <div className="collection-list">{state.collections.map(collection => {const count=state.collectionMemories.filter(x=>x.collectionId===collection.id).length;return <button type="button" className="collection-row" key={collection.id} onClick={()=>setSelectedCollectionId(collection.id)}><Images size={21}/><div><strong>{collection.name}</strong><span>{count} {count===1?'recuerdo':'recuerdos'}</span></div><ChevronRight size={18}/></button>})}</div> : <p className="album-empty">Crea tu primera colección para ordenar tus recuerdos.</p>}</> : <>
        {memories.length ? <AlbumMemoryGrid memories={memories} onOpen={onOpen} grouped={mode==='years'} challengeTitles={challengeTitles}/> : <div className="album-empty album-empty-gallery"><span className="album-empty-icon"><Images size={24}/></span><strong>{mode==='challenges'?'Todavía no hay fotos de retos':'Tu álbum está listo para llenarse'}</strong><small>{mode==='challenges'?'Las fotos vinculadas a retos aparecerán aquí.':'Guarda un recuerdo y lo verás aquí.'}</small></div>}
      </>}
    </>}
  </div>
}

function CollectionComposer({ onClose, onSave }: { onClose: () => void; onSave: (name: string, description: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    nameInput.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [busy, onClose])
  const submit = async (event: import('react').FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) { setError('Escribe un nombre para la colección.'); nameInput.current?.focus(); return }
    setBusy(true); setError('')
    try { await onSave(name, description) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo crear la colección.'); setBusy(false) }
  }
  return <div className="dialog-backdrop collection-composer-backdrop" role="presentation" onClick={() => { if (!busy) onClose() }}><section className="collection-composer" role="dialog" aria-modal="true" aria-labelledby="collection-composer-title" onClick={event => event.stopPropagation()}><div className="sheet-grabber"/><button type="button" className="detail-close collection-composer-close" aria-label="Cerrar" disabled={busy} onClick={onClose}><X size={19}/></button><h2 id="collection-composer-title">Nueva colección</h2><p>Guarda juntos los recuerdos que quieras volver a encontrar.</p><form onSubmit={event => void submit(event)}><label className="field-label">Nombre<input ref={nameInput} value={name} onChange={event => setName(event.target.value)} maxLength={60} placeholder="Por ejemplo, Viajes" /></label><label className="field-label">Descripción <span>(opcional)</span><textarea rows={3} value={description} onChange={event => setDescription(event.target.value)} maxLength={240} placeholder="Añade una nota para esta colección" /></label>{error && <p className="detail-error" role="alert">{error}</p>}<button type="submit" className="complete-challenge-button" disabled={busy}>{busy ? 'Creando colección…' : 'Crear colección'}</button></form></section></div>
}

function MemoryViewer({ memory, memories, collections, selectedCollectionIds, challenge, onClose, onChange, onCollections, onReplace, onUnlink }: { memory: Memory; memories: Memory[]; collections: Collection[]; selectedCollectionIds: string[]; challenge?: Challenge; onClose: () => void; onChange: (memory: Memory) => void; onCollections: (ids: string[]) => void; onReplace: (id:string,file:File)=>Promise<void>; onUnlink: () => void }) {
  const [editing,setEditing]=useState(false);const [menuOpen,setMenuOpen]=useState(false);const [title,setTitle]=useState(memory.title);const [description,setDescription]=useState(memory.description);const [location,setLocation]=useState(memory.locationName||'');const [date,setDate]=useState(localDateInput(new Date(memory.capturedAt||memory.createdAt)));const [checkedCollectionIds,setCheckedCollectionIds]=useState(selectedCollectionIds);const [actionError,setActionError]=useState('');const [replaceBusy,setReplaceBusy]=useState(false);const replaceInput=useRef<HTMLInputElement>(null)
  const [photoTransform, setPhotoTransform] = useState({ scale: 1, x: 0, y: 0 })
  const photoGesture = useRef<{ mode: 'pinch' | 'pan'; distance: number; scale: number; x: number; y: number; centerX: number; centerY: number; startX: number; startY: number } | undefined>(undefined)
  const collectionSignature = [...selectedCollectionIds].sort().join('|')
  useEffect(() => { setCheckedCollectionIds(selectedCollectionIds) }, [memory.id, collectionSignature])
  useEffect(() => { setPhotoTransform({ scale: 1, x: 0, y: 0 }); photoGesture.current = undefined }, [memory.id])
  const updateCollections = async (collectionId: string, checked: boolean) => {
    const next = checked ? [...new Set([...checkedCollectionIds, collectionId])] : checkedCollectionIds.filter(id => id !== collectionId)
    setCheckedCollectionIds(next); setActionError('')
    try { await onCollections(next) }
    catch { setCheckedCollectionIds(selectedCollectionIds); setActionError('No se pudieron guardar las colecciones de este recuerdo.') }
  }
  const index=memories.findIndex(m=>m.id===memory.id)
  const share=async()=>{try{if(!navigator.share){setActionError('Este navegador no ofrece la opción de compartir.');return}const asset=await getAsset(memory.id);if(asset&&navigator.canShare?.({files:[new File([asset.original],`${memory.title||'ChispiLog'}.jpg`,{type:asset.mimeType})]})){await navigator.share({files:[new File([asset.original],`${memory.title||'ChispiLog'}.jpg`,{type:asset.mimeType})],title:memory.title||'Recuerdo ChispiLog'});return}await navigator.share({title:memory.title||'Recuerdo ChispiLog',text:memory.description||memory.locationName||'Un recuerdo de ChispiLog'})}catch(reason){if(!(reason instanceof Error&&reason.name==='AbortError'))setActionError('No se pudo compartir este recuerdo desde el navegador.')}}
  const clampPhotoPosition = (element: HTMLButtonElement, scale: number, x: number, y: number) => {
    const image = element.querySelector<HTMLImageElement>('img.memory-image')
    const aspect = image?.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : element.clientWidth / element.clientHeight
    const baseWidth = Math.min(element.clientWidth, element.clientHeight * aspect)
    const baseHeight = aspect ? baseWidth / aspect : element.clientHeight
    const maxX = Math.max(0, (baseWidth * scale - element.clientWidth) / 2)
    const maxY = Math.max(0, (baseHeight * scale - element.clientHeight) / 2)
    return { scale, x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) }
  }
  const startPhotoGesture = (event: ReactTouchEvent<HTMLButtonElement>) => {
    if (event.touches.length === 2) {
      event.preventDefault()
      const first = event.touches[0]!, second = event.touches[1]!
      photoGesture.current = { mode: 'pinch', distance: Math.hypot(first.clientX-second.clientX, first.clientY-second.clientY), scale: photoTransform.scale, x: photoTransform.x, y: photoTransform.y, centerX: (first.clientX+second.clientX)/2, centerY: (first.clientY+second.clientY)/2, startX: 0, startY: 0 }
    } else if (event.touches.length === 1 && photoTransform.scale > 1) {
      const touch = event.touches[0]!
      photoGesture.current = { mode: 'pan', distance: 0, scale: photoTransform.scale, x: photoTransform.x, y: photoTransform.y, centerX: 0, centerY: 0, startX: touch.clientX, startY: touch.clientY }
    }
  }
  const movePhotoGesture = (event: ReactTouchEvent<HTMLButtonElement>) => {
    const gesture = photoGesture.current
    if (!gesture) return
    if (gesture.mode === 'pinch' && event.touches.length === 2) {
      event.preventDefault()
      const first = event.touches[0]!, second = event.touches[1]!
      const distance = Math.hypot(first.clientX-second.clientX, first.clientY-second.clientY)
      const centerX = (first.clientX+second.clientX)/2; const centerY = (first.clientY+second.clientY)/2
      const scale = Math.max(1, Math.min(5, gesture.scale * distance / Math.max(1, gesture.distance)))
      setPhotoTransform(clampPhotoPosition(event.currentTarget, scale, gesture.x + centerX - gesture.centerX, gesture.y + centerY - gesture.centerY))
    } else if (gesture.mode === 'pan' && event.touches.length === 1) {
      event.preventDefault()
      const touch = event.touches[0]!
      setPhotoTransform(clampPhotoPosition(event.currentTarget, gesture.scale, gesture.x + touch.clientX - gesture.startX, gesture.y + touch.clientY - gesture.startY))
    }
  }
  const endPhotoGesture = (event: ReactTouchEvent<HTMLButtonElement>) => {
    if (event.touches.length === 1 && photoTransform.scale > 1) {
      const touch = event.touches[0]!
      photoGesture.current = { mode: 'pan', distance: 0, scale: photoTransform.scale, x: photoTransform.x, y: photoTransform.y, centerX: 0, centerY: 0, startX: touch.clientX, startY: touch.clientY }
    } else if (event.touches.length === 0) {
      photoGesture.current = undefined
      if (photoTransform.scale <= 1.01) setPhotoTransform({ scale: 1, x: 0, y: 0 })
    }
  }
  const photoStyle = { '--photo-zoom': photoTransform.scale, '--photo-x': `${photoTransform.x}px`, '--photo-y': `${photoTransform.y}px` } as CSSProperties
  return <div className="viewer-backdrop" onClick={onClose}><section className="memory-viewer" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="viewer-photo-button" aria-label="Foto ampliable" style={photoStyle} onClick={() => undefined} onTouchStart={startPhotoGesture} onTouchMove={movePhotoGesture} onTouchEnd={endPhotoGesture} onDoubleClick={event=>{event.preventDefault();setPhotoTransform(value=>value.scale>1?{scale:1,x:0,y:0}:{scale:2,x:0,y:0})}}><PhotoMemory memory={memory} label={memory.title||'Recuerdo'}/></button><button className="viewer-close" onClick={onClose} aria-label="Cerrar"><X/></button><div className="viewer-actions"><button onClick={()=>{setActionError('');void share()}} aria-label="Compartir"><Share2 size={20}/></button><button onClick={()=>onChange({...memory,favorite:!memory.favorite})} aria-label={memory.favorite?'Quitar de favoritas':'Marcar favorita'}><Heart size={20} fill={memory.favorite?'currentColor':'none'}/></button><div className="viewer-menu-wrap"><button className="viewer-menu-trigger" aria-label="Más opciones" aria-expanded={menuOpen} onClick={()=>setMenuOpen(open=>!open)}><MoreHorizontal size={22}/></button>{menuOpen&&<div className="viewer-menu" role="menu"><button role="menuitem" onClick={()=>{setEditing(true);setMenuOpen(false)}}>Editar detalles</button><button role="menuitem" disabled={replaceBusy} onClick={()=>{setMenuOpen(false);replaceInput.current?.click()}}>{replaceBusy?'Guardando foto…':'Sustituir fotografía'}</button>{challenge&&<button role="menuitem" onClick={()=>{setMenuOpen(false);onUnlink()}}>Desvincular del reto</button>}</div>}</div><input ref={replaceInput} className="visually-hidden" type="file" accept="image/*" onChange={async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setReplaceBusy(true);setActionError('');try{await onReplace(memory.id,file)}catch{setActionError('No se pudo sustituir la foto. Comprueba que sea una imagen y haya espacio disponible.')}finally{setReplaceBusy(false)}}}/></div>
    {actionError&&<p className="viewer-action-error" role="alert">{actionError}</p>}
    {editing?<div className="viewer-edit"><label className="field-label">Fecha<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label className="field-label">Título<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="field-label">Descripción<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)}/></label><label className="field-label">Ubicación<input value={location} onChange={e=>setLocation(e.target.value)}/></label>{collections.length>0&&<fieldset className="collection-field"><legend>Colecciones</legend>{collections.map(c=><label key={c.id}><input type="checkbox" checked={checkedCollectionIds.includes(c.id)} onChange={e=>void updateCollections(c.id,e.target.checked)}/>{c.name}</label>)}</fieldset>}<button className="complete-challenge-button" onClick={()=>{onChange({...memory,title,description,locationName:location||null,capturedAt:date?new Date(`${date}T12:00:00`).toISOString():null});setEditing(false)}}>Guardar cambios</button></div>:<div className="viewer-info"><h2>{memory.title||'Recuerdo'}</h2><p>{new Date(memory.capturedAt||memory.createdAt).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}</p>{memory.locationName&&<p><MapPin size={16}/> {memory.locationName}</p>}{memory.description&&<p>{memory.description}</p>}{challenge&&<p className="viewer-challenge">Reto {String(challenge.number).padStart(2,'0')} · {challenge.title}</p>}</div>}
    {index < memories.length - 1 && <button type="button" className="viewer-photo-arrow viewer-photo-arrow-left" aria-label="Foto anterior" onClick={()=>onChange(memories[index+1])}><ChevronLeft size={25}/></button>}{index > 0 && <button type="button" className="viewer-photo-arrow viewer-photo-arrow-right" aria-label="Foto siguiente" onClick={()=>onChange(memories[index-1])}><ChevronRight size={25}/></button>}
  </section></div>
}

type MapPlaceGroup = { key: string; latitude: number; longitude: number; label: string; memories: Memory[] }
type MapViewState = { latitude: number; longitude: number; zoom: number }
const MAP_TILE_SIZE = 256

function coordinateToWorld(latitude: number, longitude: number, zoom: number): { x: number; y: number } {
  const scale = MAP_TILE_SIZE * 2 ** zoom
  const lat = Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI / 180
  return { x: (longitude + 180) / 360 * scale, y: (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * scale }
}

function wrapLongitude(value: number) {
  return value >= -180 && value <= 180 ? value : ((value + 180) % 360 + 360) % 360 - 180
}

function worldToCoordinate(x: number, y: number, zoom: number): { latitude: number; longitude: number } {
  const scale = MAP_TILE_SIZE * 2 ** zoom
  const n = Math.PI - 2 * Math.PI * y / scale
  return { latitude: Math.atan(Math.sinh(n)) * 180 / Math.PI, longitude: wrapLongitude(x / scale * 360 - 180) }
}

function fitMapToPlaces(places: MapPlaceGroup[], width: number, height: number): MapViewState {
  if (!places.length) return { latitude: 40.4168, longitude: -3.7038, zoom: 5 }
  for (let zoom = 16; zoom >= 2; zoom -= 1) {
    const points = places.map((place) => coordinateToWorld(place.latitude, place.longitude, zoom))
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const spanX = Math.max(...xs) - Math.min(...xs)
    const spanY = Math.max(...ys) - Math.min(...ys)
    if (spanX <= Math.max(100, width - 80) && spanY <= Math.max(100, height - 90)) {
      const center = worldToCoordinate((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, zoom)
      return { ...center, zoom }
    }
  }
  return { latitude: places[0].latitude, longitude: places[0].longitude, zoom: 2 }
}

function OpenStreetMapView({ places, selectedKey, onSelect, onMapPick, onMapBackgroundClick, initialCoords, onOpenMemory }: { places: MapPlaceGroup[]; selectedKey?: string; onSelect: (key: string) => void; onMapPick?: (point: { latitude: number; longitude: number }) => void; onMapBackgroundClick?: () => void; initialCoords?: { latitude: number; longitude: number }; onOpenMemory?: (memory: Memory) => void }) {
  const mapRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; worldX: number; worldY: number; moved: boolean } | null>(null)
  const skipClickRef = useRef(false)
  const [size, setSize] = useState({ width: 340, height: 330 })
  const [view, setView] = useState<MapViewState>(() => fitMapToPlaces(places, 340, 330))
  const placesSignature = places.map((place) => place.key).join('|')
  useEffect(() => {
    const element = mapRef.current
    if (!element) return
    const updateSize = () => setSize({ width: element.clientWidth || 340, height: element.clientHeight || 330 })
    updateSize()
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', updateSize); return () => window.removeEventListener('resize', updateSize) }
    const observer = new ResizeObserver(updateSize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (places.length) setView(fitMapToPlaces(places, size.width, size.height))
    else if (initialCoords) setView({ ...initialCoords, zoom: 13 })
    else setView(fitMapToPlaces([], size.width, size.height))
  }, [placesSignature, size.width, size.height, initialCoords?.latitude, initialCoords?.longitude])

  const center = coordinateToWorld(view.latitude, view.longitude, view.zoom)
  const tileCount = 2 ** view.zoom
  const columns = Math.ceil(size.width / MAP_TILE_SIZE) + 2
  const rows = Math.ceil(size.height / MAP_TILE_SIZE) + 2
  const firstTileX = Math.floor(center.x / MAP_TILE_SIZE) - Math.floor(columns / 2)
  const firstTileY = Math.floor(center.y / MAP_TILE_SIZE) - Math.floor(rows / 2)
  const tiles: Array<{ key: string; x: number; y: number; left: number; top: number }> = []
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const worldX = firstTileX + column
      const worldY = firstTileY + row
      if (worldY < 0 || worldY >= tileCount) continue
      const x = ((worldX % tileCount) + tileCount) % tileCount
      tiles.push({ key: `${view.zoom}/${x}/${worldY}/${worldX}`, x, y: worldY, left: worldX * MAP_TILE_SIZE - center.x + size.width / 2, top: worldY * MAP_TILE_SIZE - center.y + size.height / 2 })
    }
  }
  const markerPosition = (place: MapPlaceGroup) => {
    const point = coordinateToWorld(place.latitude, place.longitude, view.zoom)
    let dx = point.x - center.x
    const worldWidth = MAP_TILE_SIZE * tileCount
    if (dx > worldWidth / 2) dx -= worldWidth
    if (dx < -worldWidth / 2) dx += worldWidth
    return { left: size.width / 2 + dx, top: size.height / 2 + point.y - center.y }
  }
  const startDrag = (event: import('react').PointerEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('button, a')) return
    const start = coordinateToWorld(view.latitude, view.longitude, view.zoom)
    dragRef.current = { x: event.clientX, y: event.clientY, worldX: start.x, worldY: start.y, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const moveDrag = (event: import('react').PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) drag.moved = true
    const location = worldToCoordinate(drag.worldX - (event.clientX - drag.x), drag.worldY - (event.clientY - drag.y), view.zoom)
    setView((current) => ({ ...location, zoom: current.zoom }))
  }
  const zoomBy = (amount: number) => setView((current) => ({ ...current, zoom: Math.max(2, Math.min(17, current.zoom + amount)) }))
  const pickFromMap = (event: import('react').MouseEvent<HTMLDivElement>) => {
    if (skipClickRef.current || (event.target instanceof Element && event.target.closest('button, a'))) { skipClickRef.current = false; return }
    if (!onMapPick) { onMapBackgroundClick?.(); return }
    const rect = event.currentTarget.getBoundingClientRect()
    const point = worldToCoordinate(center.x + event.clientX - rect.left - size.width / 2, center.y + event.clientY - rect.top - size.height / 2, view.zoom)
    onMapPick(point)
  }

  return <div ref={mapRef} className={`osm-map-canvas ${onMapPick?'is-pickable':''}`} aria-label="Mapa interactivo de OpenStreetMap" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={() => { skipClickRef.current = !!dragRef.current?.moved; dragRef.current = null }} onPointerCancel={() => { dragRef.current = null }} onClick={pickFromMap}>
    {tiles.map((tile) => <img className="osm-tile" key={tile.key} src={`https://tile.openstreetmap.org/${view.zoom}/${tile.x}/${tile.y}.png`} alt="" draggable="false" referrerPolicy="origin" style={{ left: tile.left, top: tile.top }} />)}
    {places.map((place) => {
      const position = markerPosition(place)
      if (position.left < -28 || position.left > size.width + 28 || position.top < -40 || position.top > size.height + 8) return null
      return <button type="button" key={place.key} className={`osm-marker ${selectedKey === place.key ? 'selected' : ''}`} aria-label={`${place.label}, ${place.memories.length} ${place.memories.length === 1 ? 'recuerdo' : 'recuerdos'}`} aria-pressed={selectedKey === place.key} onClick={() => onSelect(place.key)} style={{ left: position.left, top: position.top }}><MapPin size={30} fill="currentColor" strokeWidth={2.2}/>{place.memories.length > 1 && <span>{place.memories.length}</span>}</button>
    })}
    {onOpenMemory && places.find((place) => place.key === selectedKey)?.memories[0] && (() => {
      const place = places.find((item) => item.key === selectedKey)!
      const memory = place.memories[0]
      const position = markerPosition(place)
      const left = Math.max(92, Math.min(size.width - 92, position.left))
      const top = Math.max(112, position.top - 8)
      return <button type="button" className="osm-memory-popup" aria-label={`Abrir foto: ${memory.title || place.label}`} style={{ left, top }} onClick={() => onOpenMemory(memory)}><PhotoMemory memory={memory} label={memory.title || place.label}/><span><strong>{memory.title || place.label}</strong><small>{place.memories.length > 1 ? `${place.memories.length} recuerdos · toca para ver` : 'Toca para ver la foto'}</small></span><ChevronRight size={16}/></button>
    })()}
    {onMapPick && initialCoords && <MapPin className="osm-picked-pin" size={38} fill="currentColor" strokeWidth={2.1} aria-label="Chincheta seleccionada" style={{ left: size.width / 2, top: size.height / 2 }} />}
    <div className="osm-map-controls"><button type="button" aria-label="Acercar mapa" onClick={() => zoomBy(1)}>+</button><button type="button" aria-label="Alejar mapa" onClick={() => zoomBy(-1)}>−</button></div>
    <div className="osm-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>
  </div>
}

function MapScreen({ memories, onOpen, onAdd }: { memories: Memory[]; onOpen: (memory: Memory) => void; onAdd: () => void }) {
  const located = memories.filter((memory) => Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude))
  const [year, setYear] = useState('Todos')
  const [selectedKey, setSelectedKey] = useState('')
  const memoriesWithPlace = memories.filter((memory) => (Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude)) || !!memory.locationName?.trim())
  const years = [...new Set(memoriesWithPlace.map((memory) => (memory.capturedAt || memory.createdAt).slice(0, 4)))].sort().reverse()
  const visible = year === 'Todos' ? memoriesWithPlace : memoriesWithPlace.filter((memory) => (memory.capturedAt || memory.createdAt).startsWith(year))
  const visibleLocated = visible.filter((memory) => Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude))
  const grouped = new globalThis.Map<string, MapPlaceGroup>()
  visibleLocated.forEach((memory) => {
    if (memory.latitude === null || memory.longitude === null) return
    const latitude = Number(memory.latitude.toFixed(4))
    const longitude = Number(memory.longitude.toFixed(4))
    const key = `${latitude},${longitude}`
    const existing = grouped.get(key)
    if (existing) existing.memories.push(memory)
    else grouped.set(key, { key, latitude, longitude, label: memory.locationName?.trim() || 'Ubicación guardada', memories: [memory] })
  })
  const places = [...grouped.values()]
  const selectedPlace = places.find((place) => place.key === selectedKey) || places[0]
  const namedLocations = visible.map((memory) => memory.locationName?.trim()).filter((value): value is string => !!value && value.includes(','))
  const cities = new Set(namedLocations.map((value) => value.split(',')[0].trim()).filter(Boolean))
  const countries = new Set(namedLocations.map((value) => { const parts = value.split(','); return parts[parts.length - 1]?.trim() || '' }).filter(Boolean))
  const namedWithoutCoordinates = visible.filter((memory) => !!memory.locationName?.trim() && (!Number.isFinite(memory.latitude) || !Number.isFinite(memory.longitude)))
  return <div className="map-screen"><header className="page-header"><div><p className="page-eyebrow">LUGARES QUE GUARDAMOS</p><h1>Mapa</h1></div><span className="catalog-total">{visibleLocated.length} <small>recuerdos ubicados</small></span></header>
    <label className="year-select"><span>Año</span><select value={year} onChange={(event) => { setYear(event.target.value); setSelectedKey('') }}><option>Todos</option>{years.map((value) => <option key={value}>{value}</option>)}</select><ChevronRight size={17}/></label>
    <div className="map-summary"><div><strong>{places.length}</strong><span>lugares</span></div><div><strong>{cities.size}</strong><span>ciudades indicadas</span></div><div><strong>{countries.size}</strong><span>países</span></div></div>
    <OpenStreetMapView places={places} selectedKey={selectedKey} onSelect={(key)=>setSelectedKey(current=>current===key?'':key)} onMapBackgroundClick={()=>setSelectedKey('')} onOpenMemory={onOpen}/>
    <p className="map-privacy-note">El mapa carga desde OpenStreetMap con conexión a internet. Al verlo, el servicio recibe la zona que estás consultando.</p>
    {selectedPlace ? <div className="map-place-details"><div className="map-place-heading"><div><h2>{selectedPlace.label}</h2><span>{selectedPlace.memories.length} {selectedPlace.memories.length === 1 ? 'recuerdo' : 'recuerdos'} en este lugar</span></div><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Avisar de un error</a></div>
      <div className="map-place-memories">{selectedPlace.memories.map((memory) => <button type="button" className="map-place-memory" key={memory.id} onClick={() => onOpen(memory)}><PhotoMemory memory={memory} label={memory.title || 'Recuerdo'}/><span><strong>{memory.title || 'Recuerdo'}</strong><small>{new Date(memory.capturedAt || memory.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><ChevronRight size={17}/></button>)}</div>
    </div> : <div className="map-empty-state"><Map size={23}/><div><strong>{located.length ? 'No hay recuerdos ubicados en este año' : 'Tu mapa empieza aquí'}</strong><span>{located.length ? 'Prueba con otro año o añade un recuerdo con chincheta.' : 'Al añadir una foto, toca el mapa para guardar el lugar.'}</span></div><button type="button" onClick={onAdd}>Añadir recuerdo</button></div>}
    {namedWithoutCoordinates.length > 0 && <section className="map-unlocated"><div className="section-heading"><h2>Lugares sin coordenadas</h2><span>{namedWithoutCoordinates.length}</span></div>{namedWithoutCoordinates.map((memory) => <button type="button" key={memory.id} onClick={() => onOpen(memory)}><PhotoMemory memory={memory} label={memory.title || 'Recuerdo'}/><span><strong>{memory.locationName}</strong><small>{memory.title || 'Ver recuerdo'}</small></span><ChevronRight size={17}/></button>)}</section>}
  </div>
}

function AddMenu({ onClose, onAction }: { onClose: () => void; onAction: (action: 'upload' | 'challenge' | 'collection' | 'custom-challenge') => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  const rows = [
    { key: 'upload' as const, icon: Camera, title: 'Subir fotografía', subtitle: 'Desde tu galería o cámara' },
    { key: 'challenge' as const, icon: Target, title: 'Completar un reto', subtitle: 'Añade una foto a uno de tus retos' },
    { key: 'collection' as const, icon: BookOpen, title: 'Crear colección', subtitle: 'Agrupa tus fotos por temática' },
    { key: 'custom-challenge' as const, icon: UserRound, title: 'Añadir tu propio reto', subtitle: 'Crea una idea para tu categoría personal' },
  ]
  return <div className="add-menu-backdrop" role="presentation" onClick={onClose}>
    <section className="add-menu-sheet" role="dialog" aria-modal="true" aria-labelledby="add-menu-title" onClick={event => event.stopPropagation()}>
      <div className="sheet-grabber" />
      <button className="add-menu-close" type="button" aria-label="Cerrar menú" onClick={onClose}><X size={20}/></button>
      <h2 id="add-menu-title">Añadir un recuerdo</h2>
      <div className="add-menu-options">{rows.map(({key, icon: Icon, title, subtitle}) => <button type="button" key={key} onClick={() => onAction(key)}><Icon size={23} strokeWidth={1.8}/><span><strong>{title}</strong><small>{subtitle}</small></span><ChevronRight size={18}/></button>)}</div>
    </section>
  </div>
}

function CustomChallengeComposer({ onClose, onSave }: { onClose: () => void; onSave: (title: string) => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => { titleRef.current?.focus(); const close = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close) }, [busy, onClose])
  const submit = async (event: import('react').FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!title.trim()) { setError('Escribe un título para el reto.'); titleRef.current?.focus(); return } setBusy(true); setError(''); try { await onSave(title.trim()) } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo crear el reto.'); setBusy(false) } }
  return <div className="dialog-backdrop collection-composer-backdrop" role="presentation" onClick={() => { if (!busy) onClose() }}><section className="collection-composer" role="dialog" aria-modal="true" aria-labelledby="custom-challenge-title" onClick={event => event.stopPropagation()}><div className="sheet-grabber"/><button type="button" className="detail-close collection-composer-close" aria-label="Cerrar" disabled={busy} onClick={onClose}><X size={19}/></button><span className="custom-challenge-icon"><UserRound size={25}/></span><h2 id="custom-challenge-title">Añadir tu propio reto</h2><p>Escribe el título. Lo encontrarás en la categoría Retos Personalizados.</p><form onSubmit={event => void submit(event)}><label className="field-label">Título del reto<input ref={titleRef} value={title} onChange={event => setTitle(event.target.value)} maxLength={100} placeholder="Por ejemplo, una foto en familia"/></label>{error && <p className="detail-error" role="alert">{error}</p>}<button type="submit" className="complete-challenge-button" disabled={busy}>{busy ? 'Guardando…' : 'Crear reto'}</button></form></section></div>
}

function UploadSuccess({ memory, onView, onContinue }: { memory: Memory; onView: () => void; onContinue: () => void }) {
  return <div className="upload-success-backdrop">
    <PhotoMemory memory={memory} label={memory.title || 'Foto subida'} />
    <div className="upload-success-shade" />
    <section className="upload-success-card" role="dialog" aria-modal="true" aria-labelledby="upload-success-title">
      <span className="upload-success-check"><Check size={31} strokeWidth={1.8}/></span>
      <h2 id="upload-success-title">¡Imagen subida!</h2>
      <p>Se ha añadido a tus recuerdos{memory.title ? ` como “${memory.title}”` : ''}.</p>
      <button className="upload-success-primary" type="button" onClick={onView}>Ver imagen</button>
      <button className="upload-success-secondary" type="button" onClick={onContinue}>Seguir añadiendo</button>
    </section>
  </div>
}

const TUTORIAL_KEY = 'chispi-log-tutorial-completed-v2'
const THEME_KEY = 'chispi-log-theme-v1'

function WelcomeTutorial({ onClose, onComplete }: { onClose: () => void; onComplete: () => void }) {
  const [step, setStep] = useState(0)
  const slides = [
    { title: 'Bienvenido a ChispiLog', text: 'Guarda tus mejores fotos y convierte cada salida en un recuerdo.', Icon: Camera },
    { title: 'Una app para hacer más fotos', text: 'ChispiLog está pensada para animarte a fotografiar más. Te propone metas e ideas para que siempre tengas una razón para coger la cámara.', Icon: Camera },
    { title: 'Elige una idea y sal a buscarla', text: 'Cada reto te propone una foto concreta. Sal a la calle, observa lo que te rodea y completa el reto cuando captures esa imagen.', Icon: Compass },
    { title: '150 retos para inspirarte', text: 'Hay 150 propuestas repartidas por categorías. Puedes elegir según lo que te apetezca y encontrar una idea nueva incluso en un día normal.', Icon: Images },
    { title: 'Cada foto te acerca a un hito', text: 'Completar retos y fotografiar nuevos lugares desbloquea hitos. Así tus fotos se convierten también en un progreso que puedes ver y celebrar.', Icon: Medal },
    { title: 'Añade tus fotos', text: 'Usa Añadir para guardar recuerdos libres, asociarlos a un reto o ubicarlos en el mapa.', Icon: Images },
    { title: 'Vuelve a tus recuerdos', text: 'En Álbum puedes verlos por fecha, marcar tus favoritos y crear colecciones.', Icon: Map },
    { title: 'Inspírate', text: 'En Aprende encontrarás ideas de la comunidad y recursos para seguir practicando.', Icon: GraduationCap },
  ]
  const current = slides[step]
  const Icon = current.Icon
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  return <div className="tutorial-backdrop" role="presentation" onClick={onClose}><section className="tutorial-card" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" onClick={event => event.stopPropagation()}>
    <button className="tutorial-close" type="button" aria-label="Cerrar tutorial" onClick={onClose}><X size={18}/></button>
    <div className="tutorial-progress" aria-label={`Paso ${step + 1} de ${slides.length}`}>{slides.map((slide, index) => <span key={slide.title} className={index <= step ? 'active' : ''}/>)}</div>
    <span className="tutorial-icon"><Icon size={34} strokeWidth={1.6}/></span>
    <p className="tutorial-kicker">PASO {step + 1} DE {slides.length}</p><h2 id="tutorial-title">{current.title}</h2><p className="tutorial-copy">{current.text}</p>
    <div className="tutorial-actions"><button type="button" className="tutorial-arrow" disabled={step === 0} aria-label="Paso anterior" onClick={() => setStep(value => value - 1)}><ChevronLeft size={20}/></button>{step < slides.length - 1 ? <button type="button" className="tutorial-next" onClick={() => setStep(value => value + 1)}>Siguiente <ChevronRight size={17}/></button> : <button type="button" className="tutorial-finish" onClick={onComplete}>Tutorial completado <Check size={17}/></button>}</div>
  </section></div>
}

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const addReturnScreen = useRef<Screen>('home')
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null)
  const [viewingMemory, setViewingMemory] = useState<Memory | null>(null)
  const [savedConfirmation, setSavedConfirmation] = useState<Memory | null>(null)
  const [addFormKey, setAddFormKey] = useState(0)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [collectionComposerOpen, setCollectionComposerOpen] = useState(false)
  const [customChallengeComposerOpen, setCustomChallengeComposerOpen] = useState(false)
  const [focusCollections, setFocusCollections] = useState(false)
  const [state, setState] = useState<StoredState>({ challenges: CHALLENGE_CATALOG, memories: [], completions: [], collections: [], collectionMemories: [] })
  const [achievementNotices, setAchievementNotices] = useState<{ achievement: UnlockedAchievement; sequence: number }[]>([])
  const previousAchievementState = useRef<StoredState | undefined>(undefined)
  const achievementNoticeSequence = useRef(0)
  const [startupState, setStartupState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [startupError, setStartupError] = useState('')
  const [tutorialCompleted, setTutorialCompleted] = useState(() => { try { return window.localStorage.getItem(TUTORIAL_KEY) === 'true' } catch { return false } })
  const [tutorialOpen, setTutorialOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => { try { return window.localStorage.getItem(THEME_KEY) === 'dark' } catch { return false } })

  const refresh = async () => {
    const [challenges, memories, completions, collections, collectionMemories] = await Promise.all([getAll('challenges'), getAll('memories'), getAll('completions'), getAll('collections'), getAll('collectionMemories')])
    setState({ challenges, memories: memories.sort((a,b) => (b.capturedAt || b.createdAt).localeCompare(a.capturedAt || a.createdAt)), completions, collections, collectionMemories })
  }
  useEffect(() => { let active = true; void initializeLocalData().then(async () => { const [challenges,memories,completions,collections,collectionMemories]=await Promise.all([getAll('challenges'),getAll('memories'),getAll('completions'),getAll('collections'),getAll('collectionMemories')]);if(active){setState({challenges,memories:memories.sort((a,b)=>(b.capturedAt||b.createdAt).localeCompare(a.capturedAt||a.createdAt)),completions,collections,collectionMemories});setStartupState('ready')} }).catch((error:unknown)=>{console.error('No se pudo leer el catálogo local de ChispiLog.',error);if(active){setStartupError(error instanceof Error?error.message:'No se pudieron abrir los recuerdos guardados.');setStartupState('error')}});return()=>{active=false}},[])
  useEffect(() => {
    if (startupState !== 'ready') return
    const previous = previousAchievementState.current
    if (!previous) {
      previousAchievementState.current = state
      return
    }
    let active = true
    void (async () => {
      const needsBoundaries = [...previous.memories, ...state.memories].some(memory => Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude))
      const boundaries = needsBoundaries ? await loadCountryBoundaries().catch(() => []) : []
      const before = unlockedAchievementSnapshot(previous, boundaries)
      const after = unlockedAchievementSnapshot(state, boundaries)
      const newlyUnlocked = [...after].filter(([id]) => !before.has(id))
      if (!active) return
      previousAchievementState.current = state
      const additions = newlyUnlocked.map(([, achievement]) => ({
        achievement, sequence: ++achievementNoticeSequence.current,
      }))
      if (additions.length) setAchievementNotices(current => [...current, ...additions])
    })()
    return () => { active = false }
  }, [state, startupState])
  const currentNotice = achievementNotices[0]
  useEffect(() => {
    if (!currentNotice) return
    const timer = window.setTimeout(() => setAchievementNotices(current => current.slice(1)), 3000)
    return () => window.clearTimeout(timer)
  }, [currentNotice])
  useEffect(() => { if (startupState === 'ready' && !tutorialCompleted) setTutorialOpen(true) }, [startupState, tutorialCompleted])
  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#151b25' : '#f6f2ec')
    try { window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light') } catch { /* The selected palette still works for this session. */ }
  }, [darkMode])
  const handleComplete = async (challenge: Challenge, file: File, point: { latitude: number; longitude: number }, capturedAt: string | null, description: string) => { addReturnScreen.current='challenges';const photo=await transformPhoto(file,0,false);const memory=await completeChallengeWithPhoto(challenge,file,photo,point,capturedAt,description);await refresh();setSelectedChallenge(null);setSavedConfirmation(memory) }
  const handleReplace = async (memoryId: string, file: File, point?: { latitude: number; longitude: number }) => { const photo=await transformPhoto(file,0,false);await replaceMemoryPhoto(memoryId,file,photo);let updatedMemory=(await getAll('memories')).find(memory=>memory.id===memoryId);if(updatedMemory&&point){updatedMemory={...updatedMemory,latitude:point.latitude,longitude:point.longitude};await updateMemory(updatedMemory)}await refresh();if(updatedMemory&&viewingMemory?.id===memoryId)setViewingMemory(updatedMemory);if(selectedChallenge)setSelectedChallenge(null) }
  const selectedCompletion = selectedChallenge ? state.completions.find(item=>item.challengeId===selectedChallenge.id) : undefined
  const selectedMemory = selectedCompletion ? state.memories.find(item=>item.id===selectedCompletion.memoryId) : undefined
  const saveCollection = async (name: string, description: string) => { await createCollection(name, description); await refresh(); setCollectionComposerOpen(false); setFocusCollections(true); setScreen('album') }
  const handleMemoryChange = async (memory: Memory) => {
    if (viewingMemory?.id !== memory.id) { setViewingMemory(memory); return }
    await updateMemory(memory); await refresh(); setViewingMemory(memory)
  }
  const unlinkMemory = async () => { if (!viewingMemory) return; await removeMemoryFromChallenge(viewingMemory.id); await refresh(); setViewingMemory(null) }
  const handleCollections = async (ids:string[]) => { if(!viewingMemory)return;await setMemoryCollections(viewingMemory.id,ids);await refresh() }
  const completionForMemory = viewingMemory ? state.completions.find(item=>item.memoryId===viewingMemory.id) : undefined
  const linkedChallenge = completionForMemory ? state.challenges.find(item=>item.id===completionForMemory.challengeId) : undefined
  const linkedCollectionIds = viewingMemory ? state.collectionMemories.filter(item=>item.memoryId===viewingMemory.id).map(item=>item.collectionId) : []
  const nav = (next: Screen) => { setScreen(next); setViewingMemory(null) }
  const openChallengeOrPhoto = (challenge: Challenge) => {
    const completion = state.completions.find(item => item.challengeId === challenge.id)
    const memory = completion ? state.memories.find(item => item.id === completion.memoryId) : undefined
    if (memory) setViewingMemory(memory)
    else setSelectedChallenge(challenge)
  }
  const confirmAddMemory = async (memory: Memory) => { await refresh(); setAddFormKey(value => value + 1); setSavedConfirmation(memory) }
  const viewSavedMemory = () => { if (!savedConfirmation) return; const memory = savedConfirmation; setSavedConfirmation(null); setScreen('album'); setViewingMemory(memory) }
  const continueAdding = () => { setSavedConfirmation(null); setScreen(addReturnScreen.current); setAddFormKey(value => value + 1) }
  const openAddForm = () => { addReturnScreen.current=screen; nav('add') }
  const openAddMenu = () => { setAddMenuOpen(true) }
  const completeTutorial = () => { try { window.localStorage.setItem(TUTORIAL_KEY, 'true') } catch { /* Tutorial may still be completed for this session. */ } setTutorialCompleted(true); setTutorialOpen(false) }
  const runAddAction = (action: 'upload' | 'challenge' | 'collection' | 'custom-challenge') => {
    setAddMenuOpen(false)
    if (action === 'custom-challenge') { setCustomChallengeComposerOpen(true); return }
    if (action === 'challenge') { nav('challenges'); return }
    if (action === 'collection') { setCollectionComposerOpen(true); return }
    addReturnScreen.current=screen
    nav('add')
  }
  const saveCustomChallenge = async (title: string) => { const challenge = await createCustomChallenge(title, state.challenges); await refresh(); setCustomChallengeComposerOpen(false); setScreen('challenges'); setSelectedChallenge(challenge) }
  if (startupState !== 'ready') return <main className="app-startup" aria-live="polite"><div className="startup-brand">ChispiLog</div>{startupState === 'loading' ? <><div className="startup-spinner"/><p>Abriendo tus recuerdos…</p></> : <><div className="startup-error-icon"><Images size={22}/></div><h1>No se pudo abrir ChispiLog</h1><p>{startupError}</p><button type="button" onClick={() => window.location.reload()}>Volver a intentar</button></>}</main>
  return <div className="app-shell" data-theme={darkMode ? 'dark' : 'light'}>{achievementNotices[0] && <div className="achievement-toast" role="status" aria-live="polite" aria-atomic="true" key={achievementNotices[0].sequence}><span className="achievement-toast-medal">{achievementNotices[0].achievement.countryCode && <img className="achievement-toast-flag" src={`https://hatscripts.github.io/circle-flags/flags/${achievementNotices[0].achievement.countryCode}.svg`} alt=""/>}{achievementNotices[0].achievement.artwork ? <img className="achievement-toast-art" src={`${ACHIEVEMENT_ASSET_BASE}${achievementNotices[0].achievement.artwork}`} alt=""/> : <Medal size={25} strokeWidth={1.8}/>}</span><div><strong>Hito conseguido</strong><span>{achievementNotices[0].achievement.title}</span></div></div>}<main className="app-content">
    {screen==='home'&&<HomeScreen state={state} onChallenges={()=>nav('challenges')} onOpenChallenge={openChallengeOrPhoto} onOpenMemory={setViewingMemory} onAlbum={()=>nav('album')} onAdd={openAddMenu} onTutorial={()=>setTutorialOpen(true)} darkMode={darkMode} onToggleTheme={()=>setDarkMode(value=>!value)}/>}
    {screen==='challenges'&&<ChallengesScreen state={state} onOpenChallenge={openChallengeOrPhoto} onAchievements={()=>nav('achievements')}/>}
    {screen==='achievements'&&<AchievementsScreen state={state} onBack={()=>nav('challenges')}/>}
    {screen==='add'&&<AddMemoryScreen key={addFormKey} state={state} onSaved={memory=>void confirmAddMemory(memory)}/>}
    {screen==='album'&&<AlbumScreen state={state} onOpen={setViewingMemory} onCreateCollection={()=>setCollectionComposerOpen(true)} onBackupRefresh={refresh} onAdd={openAddForm} focusCollections={focusCollections} onCollectionFocusHandled={()=>setFocusCollections(false)}/>}
    {screen==='map'&&<MapScreen memories={state.memories} onOpen={setViewingMemory} onAdd={openAddForm}/>}
    {screen==='learn'&&<LearnScreen/>}
  </main><nav className="bottom-navigation" aria-label="Navegación principal">
    <button type="button" className={screen==='home'?'active':''} onClick={()=>nav('home')}><Home size={21} fill={screen==='home'?'currentColor':'none'}/><span>Inicio</span></button>
    <button type="button" className={screen==='challenges'||screen==='achievements'?'active':''} onClick={()=>nav('challenges')}><Compass size={21}/><span>Retos</span></button>
    <button type="button" className={screen==='map'?'active':''} onClick={()=>nav('map')}><Map size={21}/><span>Mapa</span></button>
    <button type="button" className={screen==='album'?'active':''} onClick={()=>nav('album')}><Images size={21}/><span>Álbum</span></button>
    <button type="button" className={screen==='learn'?'active':''} onClick={()=>nav('learn')}><GraduationCap size={21}/><span>Aprende</span></button>
  </nav>
  {selectedChallenge&&<ChallengeDetail challenge={selectedChallenge} completed={!!selectedCompletion} memory={selectedMemory} onComplete={handleComplete} onReplace={handleReplace} onClose={()=>setSelectedChallenge(null)}/>}
  {savedConfirmation&&<UploadSuccess memory={savedConfirmation} onView={viewSavedMemory} onContinue={continueAdding}/>}
  {addMenuOpen&&<AddMenu onClose={()=>setAddMenuOpen(false)} onAction={runAddAction}/>}
  {collectionComposerOpen&&<CollectionComposer onClose={()=>setCollectionComposerOpen(false)} onSave={saveCollection}/>}
  {customChallengeComposerOpen&&<CustomChallengeComposer onClose={()=>setCustomChallengeComposerOpen(false)} onSave={saveCustomChallenge}/>}
  {viewingMemory&&<MemoryViewer key={viewingMemory.id} memory={viewingMemory} memories={state.memories} collections={state.collections} selectedCollectionIds={linkedCollectionIds} onReplace={handleReplace} onCollections={ids=>void handleCollections(ids)} challenge={linkedChallenge} onClose={()=>setViewingMemory(null)} onChange={memory=>void handleMemoryChange(memory)} onUnlink={()=>void unlinkMemory()}/>}
  {tutorialOpen&&<WelcomeTutorial onClose={()=>setTutorialOpen(false)} onComplete={completeTutorial}/>}
  </div>
}

export default App

