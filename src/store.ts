import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { ClosetItem, Place } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null
export const cloudMode = Boolean(supabase)

export async function loadData(): Promise<{ garments: ClosetItem[]; places: Place[] } | null> {
  if (!supabase) return null
  const [garmentsResult, placesResult] = await Promise.all([
    supabase.from('closet_items').select('*').order('created_at', { ascending: false }),
    supabase.from('closet_places').select('*').order('created_at', { ascending: true }),
  ])
  if (garmentsResult.error) throw garmentsResult.error
  if (placesResult.error) throw placesResult.error
  const garments = await Promise.all(garmentsResult.data.map(async row => ({ id: row.id, name: row.name, itemType: row.item_type ?? '衣物', category: row.category, color: row.color ?? '', season: row.seasons ?? [], note: row.note ?? '', favorite: row.favorite, locationId: row.location_id ?? '', photos: await Promise.all((row.photos ?? []).map(async (path: string) => { const { data, error } = await supabase!.storage.from('closet-photos').createSignedUrl(path, 3600); if (error) throw error; return data.signedUrl })), createdAt: row.created_at }))) as ClosetItem[]
  const places = placesResult.data.map(row => ({ id: row.id, name: row.name, parentId: row.parent_id, kind: row.kind })) as Place[]
  return { garments, places }
}

export async function saveGarment(garment: ClosetItem, oldPhotoUrls: string[] = [], photoNamespace?: string) {
  if (!supabase) return garment
  const paths: string[] = []
  for (let i = 0; i < garment.photos.length; i++) {
    const photo = garment.photos[i]
    if (photo.startsWith('data:')) {
      const response = await fetch(photo)
      const blob = await response.blob()
      const filename = photoNamespace ? `${photoNamespace}-${i}` : crypto.randomUUID()
      const path = `${(await supabase.auth.getUser()).data.user!.id}/${garment.id}/${filename}.${blob.type.split('/')[1] || 'jpg'}`
      const { error } = await supabase.storage.from('closet-photos').upload(path, blob, { contentType: blob.type, upsert: true })
      if (error) throw error
      paths.push(path)
    } else paths.push(photoPath(photo))
  }
  const cleanPaths = paths.filter(Boolean)
  const payload = { id: garment.id, name: garment.name, item_type: garment.itemType, category: garment.category, color: garment.color, seasons: garment.season, note: garment.note, favorite: garment.favorite, location_id: garment.locationId || null, photos: cleanPaths }
  const { error } = await supabase.from('closet_items').upsert(payload)
  if (error) throw error
  const keep = new Set(cleanPaths)
  const removed = oldPhotoUrls.map(photoPath).filter((path): path is string => Boolean(path && !keep.has(path)))
  if (removed.length) await supabase.storage.from('closet-photos').remove(removed)
  const signedPhotos = await Promise.all(cleanPaths.map(async path => { const { data, error: signedError } = await supabase.storage.from('closet-photos').createSignedUrl(path, 3600); if (signedError) throw signedError; return data.signedUrl }))
  return { ...garment, photos: signedPhotos }
}

export async function removeGarment(garment: ClosetItem) {
  if (!supabase) return
  const { error } = await supabase.from('closet_items').delete().eq('id', garment.id)
  if (error) throw error
  const paths = garment.photos.map(photoPath).filter(Boolean)
  if (paths.length) await supabase.storage.from('closet-photos').remove(paths)
}

function photoPath(photo: string) {
  const marker = '/storage/v1/object/sign/closet-photos/'
  const publicMarker = '/storage/v1/object/public/closet-photos/'
  const index = photo.indexOf(marker)
  if (index >= 0) return decodeURIComponent(photo.slice(index + marker.length).split('?')[0])
  const publicIndex = photo.indexOf(publicMarker)
  if (publicIndex >= 0) return decodeURIComponent(photo.slice(publicIndex + publicMarker.length))
  return photo
}

export async function savePlace(place: Place) {
  if (!supabase) return
  const { error } = await supabase.from('closet_places').upsert({ id: place.id, name: place.name, parent_id: place.parentId, kind: place.kind })
  if (error) throw error
}

export async function removePlace(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('closet_places').delete().eq('id', id)
  if (error) throw error
}
