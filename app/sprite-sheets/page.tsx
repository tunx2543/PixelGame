import type { Metadata } from 'next'
import { ClassSpriteSheetExporter } from '@/components/game/class-sprite-sheet-exporter'

export const metadata: Metadata = {
  title: 'Class Sprite Sheets | Pixel Quest',
  description: 'Preview and download transparent animated sprite sheets for all 15 Pixel Quest classes.',
}

export default function SpriteSheetsPage() {
  return <ClassSpriteSheetExporter />
}
