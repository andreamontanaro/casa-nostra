import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Le scale di app/globals.css che tailwind-merge da solo non conosce.
const twMerge = extendTailwindMerge({ extend: {
  theme: { radius: ['field', 'card', 'sheet'] },
  classGroups: { 'font-size': [{ text: ['display', 'display-sm', 'page', 'title', 'row', 'detail', 'label'] }] },
} })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
