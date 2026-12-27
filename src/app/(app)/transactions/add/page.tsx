'use client'
import { useRouter } from 'next/navigation'
import { EntryForm } from '@/components/money/entry-form'
import { Page, Panel } from '@/components/money/kit'

export default function AddTransactionPage() {
  const router = useRouter()
  return (
    <Page title="New entry" back="/dashboard">
      <Panel className="mx-auto max-w-lg"><EntryForm draft={{}} onDone={() => router.push('/dashboard')} /></Panel>
    </Page>
  )
}
