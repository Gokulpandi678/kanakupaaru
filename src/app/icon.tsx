import { ImageResponse } from 'next/og'
import { Logo } from '@/components/money/logo'

export const size = { width: 512, height: 512 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(<Logo size={512} />, size)
}
