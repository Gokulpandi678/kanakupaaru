import { Suspense } from 'react'
import { AuthScreen } from '@/components/money/auth-screen'

type Props = { searchParams: Promise<{ expired?: string }> }

async function Form({ searchParams }: Props) {
  const { expired } = await searchParams
  return <AuthScreen mode="forgot" expired={Boolean(expired)} />
}

export default function ForgotPasswordPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<AuthScreen mode="forgot" />}>
      <Form searchParams={searchParams} />
    </Suspense>
  )
}
