export type ItemType = '衣物' | '日用品'
export type Category = '上衣' | '下装' | '连衣裙' | '外套' | '鞋履' | '包包' | '配饰' | '其他衣物' | '洗护用品' | '护肤彩妆' | '家居用品' | '厨房用品' | '食品饮品' | '文具书籍' | '数码配件' | '清洁用品' | '健康护理' | '其他日用品'
export type Season = '春' | '夏' | '秋' | '冬' | '四季'
export type Place = { id: string; name: string; parentId: string | null; kind: 'wardrobe' | 'drawer' | 'shelf' | 'box' }
export type ClosetItem = { id: string; name: string; itemType: ItemType; category: Category; color: string; season: Season[]; note: string; favorite: boolean; locationId: string; photos: string[]; createdAt: string }

export const clothingCategories: Category[] = ['上衣', '下装', '连衣裙', '外套', '鞋履', '包包', '配饰', '其他衣物']
export const dailyCategories: Category[] = ['洗护用品', '护肤彩妆', '家居用品', '厨房用品', '食品饮品', '文具书籍', '数码配件', '清洁用品', '健康护理', '其他日用品']
export const categories: Category[] = [...clothingCategories, ...dailyCategories]
export const seasons: Season[] = ['春', '夏', '秋', '冬', '四季']
export const starterPlaces: Place[] = [
  { id: 'wardrobe-main', name: '主衣柜', parentId: null, kind: 'wardrobe' },
  { id: 'drawer-top', name: '上层抽屉', parentId: 'wardrobe-main', kind: 'drawer' },
  { id: 'shelf-knit', name: '针织层架', parentId: 'wardrobe-main', kind: 'shelf' },
  { id: 'box-winter', name: '冬季收纳盒', parentId: 'wardrobe-main', kind: 'box' },
  { id: 'wardrobe-entry', name: '玄关衣柜', parentId: null, kind: 'wardrobe' },
  { id: 'shelf-entry', name: '鞋履层架', parentId: 'wardrobe-entry', kind: 'shelf' },
]

export const starterItems: ClosetItem[] = [
  { id: 'sample-1', name: '奶油色针织开衫', itemType: '衣物', category: '上衣', color: '奶油白', season: ['秋', '冬'], note: '软软的羊毛混纺，搭牛仔裤很好看。', favorite: true, locationId: 'shelf-knit', photos: [], createdAt: '2026-11-01' },
  { id: 'sample-2', name: '雾蓝色长裙', itemType: '衣物', category: '连衣裙', color: '雾蓝', season: ['春', '夏'], note: '旅行时买的，裙摆有一点点褶。', favorite: false, locationId: 'drawer-top', photos: [], createdAt: '2026-11-02' },
  { id: 'sample-3', name: '焦糖色短靴', itemType: '衣物', category: '鞋履', color: '焦糖棕', season: ['秋', '冬'], note: '鞋跟不高，走路很舒服。', favorite: false, locationId: 'shelf-entry', photos: [], createdAt: '2026-11-03' },
  { id: 'sample-4', name: '轻薄风衣', itemType: '衣物', category: '外套', color: '燕麦色', season: ['春', '秋'], note: '春天常穿，记得配浅色围巾。', favorite: true, locationId: 'box-winter', photos: [], createdAt: '2026-11-04' },
  { id: 'sample-5', name: '雪松香氛沐浴露', itemType: '日用品', category: '洗护用品', color: '', season: [], note: '放在浴室柜下层，洗澡时用。', favorite: false, locationId: 'drawer-top', photos: [], createdAt: '2026-11-05' },
  { id: 'sample-6', name: '奶白色随行保温杯', itemType: '日用品', category: '厨房用品', color: '奶白', season: [], note: '记得每晚清洗晾干。', favorite: true, locationId: 'shelf-knit', photos: [], createdAt: '2026-11-06' },
]
