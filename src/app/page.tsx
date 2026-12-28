import type { Metadata } from 'next'
import { Landing } from '@/components/landing/landing'

export const metadata: Metadata = {
  title: 'Kanakupaaru · Know where every rupee goes',
  description: 'A minimal personal money tracker: expenses, budgets, split bills and reminders.',
}

export default function Home() {
  return <Landing />
}
