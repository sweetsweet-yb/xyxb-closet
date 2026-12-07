import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Archive, ArrowDownUp, Check, ChevronDown, ChevronRight, CirclePlus, Heart, ImagePlus, MapPin, Menu, Search, Shirt, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react'
import { categories, clothingCategories, dailyCategories, seasons, starterItems, starterPlaces, type Category, type ClosetItem, type ItemType, type Place, type Season } from './types'
import { cloudMode, loadData, removeGarment, removePlace, saveGarment, savePlace, supabase } from './store'

type View = 'all' | 'favorites' | 'places'
const localKey = 'snowbao-closet-v1'
const blank = (): ClosetItem => ({ id: crypto.randomUUID(), name: '', itemType: '衣物', category: '上衣', color: '', season: [], note: '', favorite: false, locationId: '', photos: [], createdAt: new Date().toISOString().slice(0, 10) })
const normalizeLocal = (parsed: { garments?: Partial<ClosetItem>[]; places?: Place[] }) => ({ places: parsed.places ?? starterPlaces, garments: (parsed.garments ?? []).map(item => ({ ...item, itemType: item.itemType ?? '衣物', category: item.category === ('其他' as Category) ? '其他衣物' : item.category ?? '上衣', color: item.color ?? '', season: item.season ?? [], photos: item.photos ?? [], note: item.note ?? '', favorite: item.favorite ?? false, locationId: item.locationId ?? '' })) as ClosetItem[] })
const readSavedLocal = () => { try { const value = localStorage.getItem(localKey); return value ? normalizeLocal(JSON.parse(value) as { garments?: Partial<ClosetItem>[]; places?: Place[] }) : null } catch { return null } }
const readLocal = () => readSavedLocal() ?? { garments: starterItems, places: starterPlaces }
const mappedId = (map: Record<string, string>, storageKey: string, legacyId: string) => {
  const key = `${storageKey}:${legacyId}`
  if (map[key]) return map[key]
  map[key] = crypto.randomUUID()
  localStorage.setItem(storageKey, JSON.stringify(map))
  return map[key]
}
const photoData = async (file: File) => {
  let uploadFile = file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const compressed = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.76))
      if (compressed && compressed.size < uploadFile.size) uploadFile = new File([compressed], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' })
    }
    bitmap.close()
  } catch { /* Keep the original if this browser cannot decode the image format. */ }
  return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(uploadFile) })
}
const photoBytes = (url: string) => Math.max(0, Math.floor((url.length - url.indexOf(',') - 1) * 0.75))

export default function App() {
  const [data, setData] = useState(() => cloudMode ? { garments: [] as ClosetItem[], places: [] as Place[] } : readLocal())
  const [view, setView] = useState<View>('all')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('全部物品')
  const [category, setCategory] = useState('全部类别')
  const [color, setColor] = useState('')
  const [placeFilter, setPlaceFilter] = useState('')
  const [collapsedPlaces, setCollapsedPlaces] = useState<Set<string>>(() => new Set())
  const [seasonFilter, setSeasonFilter] = useState('')
  const [editor, setEditor] = useState<ClosetItem | null>(null)
  const [detail, setDetail] = useState<ClosetItem | null>(null)
  const [addingPlace, setAddingPlace] = useState(false)
  const [placeName, setPlaceName] = useState('')
  const [placeParent, setPlaceParent] = useState('')
  const [placeKind, setPlaceKind] = useState<Place['kind']>('wardrobe')
  const [ready, setReady] = useState(!cloudMode)
  const [authReady, setAuthReady] = useState(!cloudMode)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [localLegacy, setLocalLegacy] = useState<{ garments: ClosetItem[]; places: Place[] } | null>(null)
  const [migrationDismissed, setMigrationDismissed] = useState(false)
  const [migrationBusy, setMigrationBusy] = useState(false)
  const [migrationProgress, setMigrationProgress] = useState('')
  const [notice, setNotice] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => {
    let active = true
    if (cloudMode) void (async () => {
      try { const { data: { session } } = await supabase!.auth.getSession(); if (!active) return; setUserEmail(session?.user.email ?? null); setAuthReady(true); if (session) { const remote = await loadData(); if (active && remote) setData(remote) } }
      catch (error) { if (active) setNotice(`云端连接失败：${error instanceof Error ? error.message : '请检查 Supabase 配置'}`) }
      finally { if (active) setReady(true) }
    })()
    return () => { active = false }
  }, [])
  useEffect(() => { if (!cloudMode) { try { localStorage.setItem(localKey, JSON.stringify(data)) } catch { setNotice('浏览器空间快满了，请移除部分旧照片后再保存。') } } }, [data])
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 4200); return () => clearTimeout(timer) }, [notice])
  useEffect(() => {
    if (!userEmail || !supabase) return
    let active = true
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active || !user) return
      const saved = readSavedLocal()
      const alreadyMigrated = localStorage.getItem(`${localKey}-migrated-${user.id}`) === 'true'
      setLocalLegacy(!alreadyMigrated && saved && (saved.garments.length > 0 || saved.places.length > 0) ? saved : null)
    })
    return () => { active = false }
  }, [userEmail])
  useEffect(() => { if (!addingPlace) setPlaceParent('') }, [addingPlace])
  useEffect(() => { if (!mobileMenu) return; const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMenu(false) }; window.addEventListener('keydown', closeOnEscape); return () => window.removeEventListener('keydown', closeOnEscape) }, [mobileMenu])

  const placeNameFor = (id: string) => {
    const place = data.places.find(item => item.id === id)
    if (!place) return '尚未放置'
    const parent = data.places.find(item => item.id === place.parentId)
    return parent ? `${parent.name} · ${place.name}` : place.name
  }
  const visible = useMemo(() => data.garments.filter(item => {
    const q = query.trim().toLowerCase()
    const textMatch = !q || [item.name, item.itemType, item.category, item.color, item.note, placeNameFor(item.locationId)].some(value => value.toLowerCase().includes(q))
    return textMatch && (view !== 'favorites' || item.favorite) && (typeFilter === '全部物品' || item.itemType === typeFilter) && (category === '全部类别' || item.category === category) && (!color || item.color.toLowerCase().includes(color.toLowerCase())) && (!placeFilter || item.locationId === placeFilter || data.places.find(p => p.id === item.locationId)?.parentId === placeFilter) && (!seasonFilter || item.season.includes(seasonFilter as Season))
  }), [data, query, typeFilter, category, color, placeFilter, seasonFilter, view])

  const saveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editor?.name.trim()) return
    const old = data.garments.find(item => item.id === editor.id)
    try { const saved = await saveGarment({ ...editor, name: editor.name.trim() }, old?.photos ?? []); setData(current => ({ ...current, garments: old ? current.garments.map(item => item.id === editor.id ? saved : item) : [saved, ...current.garments] })); setNotice(cloudMode ? '已同步到云端' : '已保存到这台设备'); setEditor(null) }
    catch (error) { setNotice(`保存失败：${error instanceof Error ? error.message : '请稍后再试'}`) }
  }
  const deleteItem = async (item: ClosetItem) => { if (!window.confirm(`要从收纳簿移除「${item.name}」吗？`)) return; try { await removeGarment(item); setData(current => ({ ...current, garments: current.garments.filter(row => row.id !== item.id) })); setDetail(null); setNotice('物品已移除') } catch (error) { setNotice(`删除失败：${error instanceof Error ? error.message : '请稍后再试'}`) } }
  const toggleFavorite = async (item: ClosetItem) => { const updated = { ...item, favorite: !item.favorite }; try { const saved = await saveGarment(updated, item.photos); setData(current => ({ ...current, garments: current.garments.map(row => row.id === item.id ? saved : row) })) } catch (error) { setNotice(`更新失败：${error instanceof Error ? error.message : ''}`) } }
  const createPlace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!placeName.trim()) return
    const place: Place = { id: crypto.randomUUID(), name: placeName.trim(), parentId: placeParent || null, kind: placeParent ? placeKind : 'wardrobe' }
    try { await savePlace(place); setData(current => ({ ...current, places: [...current.places, place] })); setPlaceName(''); setAddingPlace(false); setNotice('收纳位置已添加') } catch (error) { setNotice(`添加失败：${error instanceof Error ? error.message : ''}`) }
  }
  const deletePlace = async (place: Place) => {
    const descendants: Place[] = []
    const addChildren = (parentId: string) => data.places.filter(item => item.parentId === parentId).forEach(child => { descendants.push(child); addChildren(child.id) })
    addChildren(place.id)
    const subtreeIds = new Set([place.id, ...descendants.map(item => item.id)])
    if (data.garments.some(item => subtreeIds.has(item.locationId))) { setNotice('这个收纳位置里还有物品，请先移走物品后再删除。'); return }
    const message = descendants.length ? `「${place.name}」和里面的 ${descendants.length} 个空收纳位置都会删除。继续吗？` : `删除「${place.name}」这个收纳位置吗？`
    if (!window.confirm(message)) return
    try {
      for (const child of [...descendants].reverse()) await removePlace(child.id)
      await removePlace(place.id)
      setData(current => ({ ...current, places: current.places.filter(item => !subtreeIds.has(item.id)) }))
      setNotice(descendants.length ? '空收纳位置组已删除' : '收纳位置已删除')
    } catch (error) { setNotice(`删除失败：${error instanceof Error ? error.message : ''}`) }
  }

  const downloadLocalBackup = () => {
    if (!localLegacy) return
    const backup = { app: 'Snowbao Closet', formatVersion: 1, savedAt: new Date().toISOString(), ...localLegacy }
    const blobUrl = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = `snowbao-closet-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
    setNotice('本机备份已下载；原数据仍留在手机里。')
  }

  const importLocalToCloud = async () => {
    if (!localLegacy || !supabase) return
    setMigrationBusy(true)
    try {
      const { data: { user }, error } = await supabase.auth.getUser()
      if (error) throw error
      if (!user) throw new Error('登录状态已过期，请重新登录。')
      const storageKey = `${localKey}-cloud-ids-${user.id}`
      const idMap = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Record<string, string>
      const placeIds = new Map(localLegacy.places.map(place => [place.id, mappedId(idMap, storageKey, `place:${place.id}`)]))
      const depth = (place: Place): number => { let value = 0; let parentId = place.parentId; while (parentId) { value++; parentId = localLegacy.places.find(row => row.id === parentId)?.parentId ?? null } return value }
      const places = [...localLegacy.places].sort((a, b) => depth(a) - depth(b))
      for (let index = 0; index < places.length; index++) {
        const place = places[index]
        await savePlace({ ...place, id: placeIds.get(place.id)!, parentId: place.parentId ? placeIds.get(place.parentId) ?? null : null })
        setMigrationProgress(`正在同步收纳位置 ${index + 1}/${places.length}…`)
      }
      const remote = await loadData()
      for (let index = 0; index < localLegacy.garments.length; index++) {
        const item = localLegacy.garments[index]
        const id = mappedId(idMap, storageKey, `item:${item.id}`)
        const photos = await Promise.all(item.photos.map(async (photo, photoIndex) => {
          if (!photo.startsWith('data:')) return photo
          const blob = await (await fetch(photo)).blob()
          return photoData(new File([blob], `legacy-photo-${photoIndex}.jpg`, { type: blob.type || 'image/jpeg' }))
        }))
        const copy = { ...item, id, locationId: item.locationId ? placeIds.get(item.locationId) ?? '' : '', photos }
        const existing = remote?.garments.find(row => row.id === id)
        await saveGarment(copy, existing?.photos ?? [], 'migration')
        setMigrationProgress(`正在同步物品 ${index + 1}/${localLegacy.garments.length}…`)
      }
      const updated = await loadData()
      if (updated) setData(updated)
      localStorage.setItem(`${localKey}-migrated-${user.id}`, 'true')
      setLocalLegacy(null)
      setMigrationDismissed(true)
      setMigrationProgress('')
      setNotice(`同步完成：${localLegacy.garments.length} 件物品和 ${localLegacy.places.length} 个收纳位置。本机原数据仍保留。`)
    } catch (error) {
      setMigrationProgress('')
      setNotice(`导入未完成：${error instanceof Error ? error.message : '请检查网络后重试'}。本机原数据和已下载备份都未删除。`)
    } finally { setMigrationBusy(false) }
  }

  const clearFilters = () => { setQuery(''); setTypeFilter('全部物品'); setCategory('全部类别'); setColor(''); setPlaceFilter(''); setSeasonFilter('') }
  const currentTitle = view === 'favorites' ? '心头好' : view === 'places' ? '收纳位置' : '我的收纳簿'
  const submitAuth = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!supabase) return; setAuthBusy(true); try { if (authMode === 'signup') { const { data, error } = await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword }); if (error) throw error; if (!data.session) { setNotice('注册成功！请先到邮箱确认，再回来登录。'); setAuthMode('signin'); return } setUserEmail(data.user?.email ?? authEmail); const remote = await loadData(); if (remote) setData(remote) } else { const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword }); if (error) throw error; setUserEmail(data.user.email ?? authEmail); const remote = await loadData(); if (remote) setData(remote) } } catch (error) { setNotice(error instanceof Error ? error.message : '登录失败，请稍后再试') } finally { setAuthBusy(false) } }
  const itemForm = (item: ClosetItem) => <form className="item-form" onSubmit={saveItem}>
    <div className="modal-head"><div><span className="eyebrow">CLOSET COLLECTION</span><h2>{data.garments.some(row => row.id === item.id) ? '编辑物品' : '添加新物品'}</h2></div><button className="icon-btn" type="button" onClick={() => setEditor(null)} aria-label="关闭"><X size={19} /></button></div>
    <label className="upload-box">{item.photos.length ? <div className="preview-strip">{item.photos.map((photo, index) => <div className="preview-thumb" key={`${photo.slice(0, 16)}-${index}`}><img src={photo} alt="物品照片" /><button type="button" onClick={event => { event.preventDefault(); setEditor({ ...item, photos: item.photos.filter((_, i) => i !== index) }) }}>×</button></div>)}<span className="add-thumb"><ImagePlus size={20} />再添加</span></div> : <><span className="upload-icon"><ImagePlus size={22} /></span><span>添加物品照片</span><small>可一次选择多张照片</small></>}<input type="file" accept="image/*" multiple onChange={async event => { const files = Array.from(event.target.files ?? []).slice(0, 8 - item.photos.length); const tooLarge = files.some(file => file.size > 8 * 1024 * 1024); if (tooLarge) setNotice('单张照片不能超过 8 MB'); const accepted = files.filter(file => file.size <= 8 * 1024 * 1024); try { const photos = await Promise.all(accepted.map(photoData)); const projected = data.garments.filter(row => row.id !== item.id).reduce((sum, row) => sum + row.photos.reduce((sub, photo) => sub + photoBytes(photo), 0), 0) + item.photos.reduce((sum, photo) => sum + photoBytes(photo), 0) + photos.reduce((sum, photo) => sum + photoBytes(photo), 0); if (!cloudMode && projected > 1_100_000) setNotice('本地模式的照片空间有限；删几张旧照片，或先连接 Supabase 云端再上传。'); else setEditor({ ...item, photos: [...item.photos, ...photos] }) } catch { setNotice('读取照片失败，请换一张图片再试。') }; event.target.value = '' }} /></label>
    <div className="form-grid"><label className="field wide">物品名称<input required autoFocus placeholder={item.itemType === '衣物' ? '例如：奶油色针织开衫' : '例如：雪松香氛沐浴露'} value={item.name} onChange={event => setEditor({ ...item, name: event.target.value })} /></label>
      <label className="field">物品类型<select value={item.itemType} onChange={event => { const itemType = event.target.value as ItemType; setEditor({ ...item, itemType, category: itemType === '衣物' ? '上衣' : '洗护用品', color: '', season: [] }) }}><option>衣物</option><option>日用品</option></select></label>
      <label className="field">类别<select value={item.category} onChange={event => setEditor({ ...item, category: event.target.value as Category })}>{(item.itemType === '衣物' ? clothingCategories : dailyCategories).map(value => <option key={value}>{value}</option>)}</select></label>
      {item.itemType === '衣物' && <label className="field">颜色<input placeholder="例如：雾蓝" value={item.color} onChange={event => setEditor({ ...item, color: event.target.value })} /></label>}
      <label className="field wide">收纳位置<select value={item.locationId} onChange={event => setEditor({ ...item, locationId: event.target.value })}><option value="">暂未放置</option>{data.places.map(place => <option key={place.id} value={place.id}>{placeNameFor(place.id)}</option>)}</select></label>
      {item.itemType === '衣物' && <fieldset className="field wide"><legend>适合季节</legend><div className="chip-options">{seasons.map(value => <button type="button" key={value} className={`choice-chip ${item.season.includes(value) ? 'selected' : ''}`} onClick={() => setEditor({ ...item, season: item.season.includes(value) ? item.season.filter(s => s !== value) : [...item.season, value] })}>{value}季</button>)}</div></fieldset>}
      <label className="field wide">备注<textarea rows={3} placeholder="使用期限、放置位置、补货提醒……" value={item.note} onChange={event => setEditor({ ...item, note: event.target.value })} /></label>
    </div>
    <label className="favorite-toggle"><input type="checkbox" checked={item.favorite} onChange={event => setEditor({ ...item, favorite: event.target.checked })} /><Heart size={17} fill={item.favorite ? 'currentColor' : 'none'} />收藏这件物品</label>
    <div className="modal-actions"><button type="button" className="btn quiet" onClick={() => setEditor(null)}>取消</button><button className="btn primary" type="submit"><Check size={17} />保存物品</button></div>
  </form>

  if (cloudMode && authReady && !userEmail) return <div className="auth-page"><div className="auth-card"><a className="brand auth-brand" href="#top"><span className="brand-mark"><Sparkles size={19} /></span><span><strong>雪宝 Closet</strong><small>一个装着喜欢的衣橱</small></span></a><span className="eyebrow">YOUR PERSONAL CLOSET</span><h1>{authMode === 'signin' ? '欢迎回来。' : '为衣橱建一个家。'}</h1><p>登录后，雪宝的衣物和照片会在你的设备间同步。</p><form onSubmit={submitAuth}><label className="field">电子邮箱<input type="email" required autoComplete="email" value={authEmail} onChange={event => setAuthEmail(event.target.value)} placeholder="you@example.com" /></label><label className="field">密码<input type="password" required minLength={6} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} value={authPassword} onChange={event => setAuthPassword(event.target.value)} placeholder="至少 6 位" /></label><button className="btn primary auth-submit" disabled={authBusy}>{authBusy ? '请稍候…' : authMode === 'signin' ? '登录衣橱' : '创建账户'}</button></form><button className="auth-switch" onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}>{authMode === 'signin' ? '还没有账户？创建一个' : '已经有账户？返回登录'}</button>{notice && <div className="auth-notice">{notice}</div>}</div></div>

  return <div className="app-shell">
    {mobileMenu && <button type="button" className="mobile-menu-backdrop" onClick={() => setMobileMenu(false)} aria-label="关闭菜单" />}
    <aside className={`sidebar ${mobileMenu ? 'menu-open' : ''}`}>
      <a className="brand" href="#top" onClick={() => setMobileMenu(false)}><span className="brand-mark"><Sparkles size={19} /></span><span><strong>雪宝 Closet</strong><small>一个装着喜欢的衣橱</small></span></a>
      <div className="nav-label">我的空间</div>
      <nav className="main-nav"><button className={view === 'all' ? 'active' : ''} onClick={() => { setView('all'); setMobileMenu(false) }}><Shirt size={18} />全部物品<span>{data.garments.length}</span></button><button className={view === 'favorites' ? 'active' : ''} onClick={() => { setView('favorites'); setMobileMenu(false) }}><Heart size={18} />心头好<span>{data.garments.filter(item => item.favorite).length}</span></button><button className={view === 'places' ? 'active' : ''} onClick={() => { setView('places'); setMobileMenu(false) }}><Archive size={18} />收纳位置<span>{data.places.filter(p => !p.parentId).length}</span></button></nav>
      <div className="sidebar-divider" /><div className="nav-label location-label">快速找位置 <button className="mini-add" onClick={() => { setPlaceParent(''); setAddingPlace(true) }} aria-label="添加位置"><CirclePlus size={16} /></button></div>
      <div className="location-nav">{data.places.filter(place => !place.parentId).map(root => <div key={root.id}><div className="location-root-row"><button className="location-expand" aria-label={`${collapsedPlaces.has(root.id) ? '展开' : '收起'}${root.name}`} aria-expanded={!collapsedPlaces.has(root.id)} onClick={() => setCollapsedPlaces(current => { const next = new Set(current); if (next.has(root.id)) next.delete(root.id); else next.add(root.id); return next })}>{collapsedPlaces.has(root.id) ? <ChevronRight size={14} /> : <ChevronDown size={14} />}</button><button className="location-root" onClick={() => { setView('all'); setPlaceFilter(placeFilter === root.id ? '' : root.id) }}><MapPin size={15} />{root.name}</button></div>{!collapsedPlaces.has(root.id) && data.places.filter(child => child.parentId === root.id).map(child => <button className={`location-child ${placeFilter === child.id ? 'selected' : ''}`} key={child.id} onClick={() => { setView('all'); setPlaceFilter(placeFilter === child.id ? '' : child.id) }}>{child.name}<span>{data.garments.filter(item => item.locationId === child.id).length}</span></button>)}</div>)}</div>
      <div className="sidebar-bottom"><div className="avatar">雪</div><div><strong>{userEmail ?? '雪宝的衣橱'}</strong><small>{cloudMode ? '云端同步' : '仅此设备保存'}</small></div>{cloudMode && <button className="text-action" onClick={() => void supabase!.auth.signOut().then(() => { setUserEmail(null); setData({ garments: [], places: [] }) })}>退出</button>}</div>
    </aside>

    <main className="main-area" id="top">
      <header className="topbar"><button className="icon-btn mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="菜单"><Menu size={20} /></button><div className="breadcrumb">雪宝的空间 <ChevronRight size={14} /> <strong>{currentTitle}</strong></div><div className="topbar-right"><span className={`sync-state ${cloudMode ? 'online' : ''}`}><i />{cloudMode ? '云端已连接' : '本地模式'}</span><span className="top-avatar">雪</span></div></header>
      <div className="content-wrap">
        {!ready ? <div className="loading-state"><span className="spinner" />正在整理你的衣橱…</div> : <>
          <section className="welcome-row"><div><div className="eyebrow">YOUR PERSONAL COLLECTION <span>✦</span></div><h1>{currentTitle}<span className="title-period">.</span></h1><p>{view === 'places' ? '给每一件物品，安排一个舒服的位置。' : '把喜欢的衣物和日常小物都好好收藏。'}</p></div><div className="welcome-art"><div className="sun-orb" /><span className="art-sparkle one">✳</span><span className="art-sparkle two">✦</span><div className="art-tag">little things<br />I love</div></div></section>
          <section className="stats-row"><div className="stat-card"><span>收纳物品</span><strong>{data.garments.length.toString().padStart(2, '0')}</strong><small>件喜欢的小物</small></div><div className="stat-card"><span>心头好</span><strong>{data.garments.filter(item => item.favorite).length.toString().padStart(2, '0')}</strong><small>件特别收藏</small></div><div className="stat-card"><span>收纳空间</span><strong>{data.places.filter(p => !p.parentId).length.toString().padStart(2, '0')}</strong><small>个柜子和空间</small></div><div className="quote-card"><Sparkles size={16} /><span>收好喜欢的东西，<br />把日常过得柔软一点。</span></div></section>
          {view === 'places' ? <section className="places-section"><div className="section-heading"><div><span className="eyebrow">WHERE THINGS LIVE</span><h2>收纳位置</h2></div><button className="btn primary" onClick={() => setAddingPlace(true)}><CirclePlus size={17} />添加位置</button></div><div className="place-grid">{data.places.filter(place => !place.parentId).map(root => <div className="place-card" key={root.id}><div className="place-card-head"><span className="place-icon"><Archive size={19} /></span><button className="text-action" onClick={() => void deletePlace(root)}>删除衣柜和空子位置</button></div><h3>{root.name}</h3><div className="subplaces">{data.places.filter(place => place.parentId === root.id).map(place => <div className="subplace-row" key={place.id}><button onClick={() => { setView('all'); setPlaceFilter(place.id) }}><span>{place.kind === 'drawer' ? '▤' : place.kind === 'box' ? '□' : '▱'} {place.name}</span><small>{data.garments.filter(item => item.locationId === place.id).length} 件</small></button><button className="subplace-delete" onClick={() => void deletePlace(place)} aria-label={`删除${place.name}`} title="删除这个空位置"><Trash2 size={14} /></button></div>)}</div><button className="add-subplace" onClick={() => { setPlaceParent(root.id); setPlaceKind('drawer'); setAddingPlace(true) }}><CirclePlus size={15} />添加抽屉 / 层架 / 收纳盒</button></div>)}</div></section> : <>
            <section className="wardrobe-section"><div className="section-heading"><div><span className="eyebrow">A LITTLE BIT OF EVERYTHING</span><h2>{view === 'favorites' ? '值得珍藏' : placeFilter ? placeNameFor(placeFilter) : '物品清单'} <span className="result-count">{visible.length}</span></h2></div><button className="btn primary add-button" onClick={() => setEditor(blank())}><CirclePlus size={17} />添加物品</button></div>
              <div className="toolbar"><label className="search-box"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索名称、类别、颜色、位置…" /><kbd>⌘ K</kbd></label><label className="filter-select"><SlidersHorizontal size={16} /><select value={typeFilter} onChange={event => { setTypeFilter(event.target.value); setCategory('全部类别') }}><option>全部物品</option><option>衣物</option><option>日用品</option></select></label><label className="filter-select"><select value={category} onChange={event => setCategory(event.target.value)}><option>全部类别</option>{(typeFilter === '衣物' ? clothingCategories : typeFilter === '日用品' ? dailyCategories : categories).map(value => <option key={value}>{value}</option>)}</select></label><label className="filter-select season-filter"><select value={seasonFilter} onChange={event => setSeasonFilter(event.target.value)}><option value="">所有季节</option>{seasons.map(value => <option key={value} value={value}>{value}季</option>)}</select></label><label className="color-filter"><span>颜色</span><input value={color} onChange={event => setColor(event.target.value)} placeholder="任意" /></label><button className="sort-btn" onClick={() => setData(current => ({ ...current, garments: [...current.garments].reverse() }))}><ArrowDownUp size={15} />最近添加</button></div>
              {(placeFilter || typeFilter !== '全部物品' || category !== '全部类别' || color || seasonFilter) && <div className="active-filter-row"><span>筛选中</span>{placeFilter && <button onClick={() => setPlaceFilter('')}>{placeNameFor(placeFilter)} ×</button>}{typeFilter !== '全部物品' && <button onClick={() => setTypeFilter('全部物品')}>{typeFilter} ×</button>}{category !== '全部类别' && <button onClick={() => setCategory('全部类别')}>{category} ×</button>}{color && <button onClick={() => setColor('')}>颜色：{color} ×</button>}{seasonFilter && <button onClick={() => setSeasonFilter('')}>{seasonFilter}季 ×</button>}<button className="clear-filter" onClick={clearFilters}>清除筛选</button></div>}
              {visible.length ? <div className="garment-grid">{visible.map((item, index) => <article className="garment-card" key={item.id} style={{ animationDelay: `${index * 45}ms` }}><button className="card-photo" onClick={() => setDetail(item)} aria-label={`查看${item.name}`}>{item.photos[0] ? <img src={item.photos[0]} alt={item.name} /> : <span className={`photo-placeholder tone-${index % 5}`}><span className="hanger">♧</span><small>{item.category}</small></span>}<span className="card-category">{item.category}</span><button type="button" className={`heart-button ${item.favorite ? 'is-favorite' : ''}`} onClick={event => { event.stopPropagation(); void toggleFavorite(item) }} aria-label="收藏"><Heart size={17} fill={item.favorite ? 'currentColor' : 'none'} /></button><span className="photo-count">{item.photos.length ? `▧ ${item.photos.length}` : '✧'}</span></button><button className="garment-info" onClick={() => setDetail(item)}><strong>{item.name}</strong><span className="garment-color"><i style={{ background: colorSwatch(item.color) }} />{item.color || '未填写颜色'}</span><span className="garment-location"><MapPin size={13} />{placeNameFor(item.locationId)}</span><span className="garment-seasons">{item.season.map(season => <i key={season}>{season}季</i>)}</span></button></article>)}</div> : <div className="empty-state"><div className="empty-icon"><Shirt size={26} /></div><h3>{data.garments.length ? '没有找到符合条件的衣物' : '衣橱还空空的'}</h3><p>{data.garments.length ? '试试换个搜索词，或清除筛选条件。' : '从添加第一件喜欢的衣服开始吧。'}</p>{data.garments.length ? <button className="btn quiet" onClick={clearFilters}>清除筛选</button> : <button className="btn primary" onClick={() => setEditor(blank())}><CirclePlus size={17} />添加第一件衣物</button>}</div>}
            </section></>}
          <footer className="page-footer"><span>MADE WITH <Heart size={12} fill="currentColor" /> FOR SNOWBAO</span><span>慢慢整理，也慢慢喜欢生活。</span></footer>
        </>}
      </div>
    </main>

    {localLegacy && migrationDismissed && cloudMode && userEmail && <button className="migration-reopen" onClick={() => setMigrationDismissed(false)}>从手机导入旧资料</button>}
    {localLegacy && !migrationDismissed && cloudMode && userEmail && <div className="overlay"><section className="modal migration-modal"><div className="modal-head"><div><span className="eyebrow">KEEP YOUR LITTLE THINGS SAFE</span><h2>发现这台手机里的旧资料</h2></div></div><p>找到 {localLegacy.garments.length} 件物品和 {localLegacy.places.length} 个收纳位置。先下载一份包含照片的备份，再确认导入到当前登录的 Supabase 账号。</p><p className="migration-note">导入只会复制资料，不会删除手机里的原数据。若中途失败，可以安全重试。</p>{migrationProgress && <div className="migration-progress"><span className="spinner" />{migrationProgress}</div>}<div className="migration-actions"><button className="btn quiet" onClick={() => setMigrationDismissed(true)} disabled={migrationBusy}>稍后再说</button><button className="btn quiet" onClick={downloadLocalBackup} disabled={migrationBusy}>下载手机备份</button><button className="btn primary" onClick={() => void importLocalToCloud()} disabled={migrationBusy}>{migrationBusy ? '正在安全同步…' : '导入到云端'}</button></div></section></div>}
    {notice && <div className="toast"><span>{notice}</span><button onClick={() => setNotice('')}><X size={15} /></button></div>}
    {editor && <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) setEditor(null) }}><div className="modal">{itemForm(editor)}</div></div>}
    {addingPlace && <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) setAddingPlace(false) }}><form className="modal place-form" onSubmit={createPlace}><div className="modal-head"><div><span className="eyebrow">A PLACE FOR EVERYTHING</span><h2>添加收纳位置</h2></div><button className="icon-btn" type="button" onClick={() => setAddingPlace(false)}><X size={19} /></button></div><label className="field">位置名称<input autoFocus required placeholder="例如：换季收纳箱" value={placeName} onChange={event => setPlaceName(event.target.value)} /></label><label className="field">放在哪个衣柜<select value={placeParent} onChange={event => setPlaceParent(event.target.value)}><option value="">作为一个新的衣柜</option>{data.places.filter(place => !place.parentId).map(place => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>{placeParent && <label className="field">位置类型<select value={placeKind} onChange={event => setPlaceKind(event.target.value as Place['kind'])}><option value="drawer">抽屉</option><option value="shelf">层架</option><option value="box">收纳盒</option></select></label>}<div className="modal-actions"><button type="button" className="btn quiet" onClick={() => setAddingPlace(false)}>取消</button><button className="btn primary" type="submit"><Check size={17} />保存位置</button></div></form></div>}
    {detail && <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) setDetail(null) }}><div className="modal detail-modal"><div className="modal-head"><div><span className="eyebrow">A FAVORITE PIECE</span><h2>物品详情</h2></div><button className="icon-btn" onClick={() => setDetail(null)}><X size={19} /></button></div>{detail.photos.length ? <div className="detail-photos">{detail.photos.map((photo, index) => <img key={index} src={photo} alt={`${detail.name} ${index + 1}`} />)}</div> : <div className="detail-placeholder"><Shirt size={38} /></div>}<div className="detail-title"><div><span className="eyebrow">{detail.category} · {detail.color || '颜色未填写'}</span><h2>{detail.name}</h2></div><button className={`heart-button detail-heart ${detail.favorite ? 'is-favorite' : ''}`} onClick={() => { void toggleFavorite(detail); setDetail({ ...detail, favorite: !detail.favorite }) }}><Heart size={20} fill={detail.favorite ? 'currentColor' : 'none'} /></button></div><div className="detail-facts"><span><MapPin size={15} />{placeNameFor(detail.locationId)}</span><span>适合季节　{detail.season.length ? detail.season.map(season => `${season}季`).join('、') : '未填写'}</span></div>{detail.note && <p className="detail-note">{detail.note}</p>}<div className="detail-date">加入衣橱 · {detail.createdAt}</div><div className="modal-actions spread"><button className="text-action danger" onClick={() => void deleteItem(detail)}>删除物品</button><div><button className="btn quiet" onClick={() => setDetail(null)}>关闭</button><button className="btn primary" onClick={() => { setEditor(detail); setDetail(null) }}>编辑物品</button></div></div></div></div>}
  </div>
}

function colorSwatch(value: string) { const colors: Record<string, string> = { 奶油白: '#eee5d7', 雾蓝: '#a9bbc6', 焦糖棕: '#a46e4e', 燕麦色: '#d4c5ad', 黑色: '#383838', 白色: '#f5f3ee', 红色: '#bf6e69', 蓝色: '#718aa1', 绿色: '#819079', 粉色: '#d6aab0', 卡其: '#b6a27e' }; return colors[value] ?? '#c9bfb1' }
