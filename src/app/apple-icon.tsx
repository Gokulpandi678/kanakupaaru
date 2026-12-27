import { ImageResponse } from 'next/og'
import { Logo } from '@/components/money/logo'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(<Logo size={180} rounded={false} />, size)
}
