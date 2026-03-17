export interface PostTag {
  value: string;
  label: string;
  color: string; // tailwind bg class for light
  darkColor: string; // tailwind bg class for dark
  textColor: string;
  darkTextColor: string;
}

// Default hardcoded tags
export const DEFAULT_TAGS: PostTag[] = [
  { value: "cosplay", label: "Cosplay", color: "bg-purple-100", darkColor: "bg-purple-900/40", textColor: "text-purple-700", darkTextColor: "text-purple-300" },
  { value: "game", label: "Game", color: "bg-blue-100", darkColor: "bg-blue-900/40", textColor: "text-blue-700", darkTextColor: "text-blue-300" },
  { value: "khoegacha", label: "Khoe Gacha", color: "bg-yellow-100", darkColor: "bg-yellow-900/40", textColor: "text-yellow-700", darkTextColor: "text-yellow-300" },
  { value: "irl", label: "IRL", color: "bg-green-100", darkColor: "bg-green-900/40", textColor: "text-green-700", darkTextColor: "text-green-300" },
  { value: "trainghiem", label: "Trải nghiệm", color: "bg-orange-100", darkColor: "bg-orange-900/40", textColor: "text-orange-700", darkTextColor: "text-orange-300" },
  { value: "review", label: "Review", color: "bg-pink-100", darkColor: "bg-pink-900/40", textColor: "text-pink-700", darkTextColor: "text-pink-300" },
  { value: "reviewanime", label: "Review Anime", color: "bg-indigo-100", darkColor: "bg-indigo-900/40", textColor: "text-indigo-700", darkTextColor: "text-indigo-300" },
  { value: "reviewmanga", label: "Review Manga", color: "bg-teal-100", darkColor: "bg-teal-900/40", textColor: "text-teal-700", darkTextColor: "text-teal-300" },
  { value: "art", label: "Art", color: "bg-rose-100", darkColor: "bg-rose-900/40", textColor: "text-rose-700", darkTextColor: "text-rose-300" },
  { value: "sharemusic", label: "Share Music", color: "bg-cyan-100", darkColor: "bg-cyan-900/40", textColor: "text-cyan-700", darkTextColor: "text-cyan-300" },
  { value: "meme", label: "Meme", color: "bg-amber-100", darkColor: "bg-amber-900/40", textColor: "text-amber-700", darkTextColor: "text-amber-300" },
];

// Color palette for dynamically created tags
const DYNAMIC_TAG_COLORS = [
  { color: "bg-violet-100", darkColor: "bg-violet-900/40", textColor: "text-violet-700", darkTextColor: "text-violet-300" },
  { color: "bg-lime-100", darkColor: "bg-lime-900/40", textColor: "text-lime-700", darkTextColor: "text-lime-300" },
  { color: "bg-fuchsia-100", darkColor: "bg-fuchsia-900/40", textColor: "text-fuchsia-700", darkTextColor: "text-fuchsia-300" },
  { color: "bg-emerald-100", darkColor: "bg-emerald-900/40", textColor: "text-emerald-700", darkTextColor: "text-emerald-300" },
  { color: "bg-sky-100", darkColor: "bg-sky-900/40", textColor: "text-sky-700", darkTextColor: "text-sky-300" },
  { color: "bg-red-100", darkColor: "bg-red-900/40", textColor: "text-red-700", darkTextColor: "text-red-300" },
  { color: "bg-stone-100", darkColor: "bg-stone-900/40", textColor: "text-stone-700", darkTextColor: "text-stone-300" },
];

export function getColorForIndex(index: number) {
  return DYNAMIC_TAG_COLORS[index % DYNAMIC_TAG_COLORS.length];
}

// Mutable runtime list that gets populated from DB
let _allTags: PostTag[] = [...DEFAULT_TAGS];

export function setAllTags(tags: PostTag[]) {
  _allTags = tags;
}

// For backward compat - this is now a getter
export const POST_TAGS: PostTag[] = DEFAULT_TAGS;

export function getAllTags(): PostTag[] {
  return _allTags;
}

export const getTagByValue = (value: string): PostTag | undefined =>
  _allTags.find(t => t.value === value);
