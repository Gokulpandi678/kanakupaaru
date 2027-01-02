import { Suspense } from 'react'
import type { Metadata } from 'next'
import { JoinScreen } from '@/components/money/groups/join-screen'
import { Loading } from '@/components/money/kit'

// The link itself is the key to the group, so never send it on as a referrer
export const metadata: Metadata = { title: 'Join group', referrer: 'no-referrer', robots: { index: false } }

export default function JoinPage({ params }: PageProps<'/join/[token]'>) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ token }) => <JoinScreen token={token} />)}
    </Suspense>
  )
}
