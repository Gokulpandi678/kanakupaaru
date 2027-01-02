'use client'
import { useLayoutEffect, useState } from 'react'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import { ArrowRight, BarChart3, Bell, FileDown, Moon, Plus, Smartphone, Sun, Target, Users, UsersRound, Wallet } from 'lucide-react'
import { Logo } from '@/components/money/logo'
import { STYLES } from '@/lib/prefs'
import { cn } from '@/lib/utils'
import { Calculators } from './calculators'
import { Replica } from './replica'

const PROBLEMS = [
  ['“Where did my salary go?”', 'Every expense lands in a category. Home shows where the month went, without a spreadsheet.'],
  ['“Who still owes me for that dinner?”', 'Split the bill as you add it. Each person has a running balance you can settle in a tap.'],
  ['“Who paid what on the trip?”', 'Make a group and send a link. Everyone adds expenses and sees the same numbers, with who pays whom worked out.'],
  ['“I forgot the card bill again.”', 'Set a payment reminder, once or repeating. It shows up before the due date.'],
  ['“I only notice overspending at month end.”', 'Limits by week, month or any dates, with an alert at 50, 80, 90 or 100 percent.'],
  ['“My money is in four places.”', 'Bank, cash, wallet and card sit side by side. Transfers between them never count as spending.'],
]

const FEATURES = [
  { icon: Plus, title: 'Add in seconds', text: 'Press N, type an amount, save. Tap a past entry to repeat it.' },
  { icon: Users, title: 'Split and settle', text: 'Equal or exact shares. Lending and borrowing stay separate from spending.' },
  { icon: UsersRound, title: 'Groups with friends', text: 'Invite by link. Split equally or by amount, then settle up with a confirmation.' },
  { icon: Wallet, title: 'Every account', text: 'Balances across bank, cash, wallets and cards, always up to date.' },
  { icon: Target, title: 'Budgets that guide', text: 'See what you can safely spend each day for the rest of the month.' },
  { icon: Bell, title: 'Reminders', text: 'Rent, EMI, friends who owe you. Weekly or monthly, with device alerts.' },
  { icon: BarChart3, title: 'Plain-language reports', text: 'Six-month trends and a short list of what stands out.' },
  { icon: FileDown, title: 'Take your data', text: 'Export every entry as CSV, or a PDF report with charts.' },
  { icon: Smartphone, title: 'Install it', text: 'Add it to your phone’s home screen and it opens like an app.' },
]

const FAQ = [
  ['Does it connect to my bank?', 'No. You enter what you spend, so there are no bank passwords to hand over.'],
  ['Who can see my data?', 'Your accounts, budgets and personal entries are yours alone. In a group, its members see the shared expenses and payments, never your accounts or balances.'],
  ['How do I split with friends?', 'Make a group, add their names and send the invite link. They sign in, pick their name and see the same expenses.'],
  ['Can I get my data out?', 'Yes. Export CSV from Settings, or download a PDF report for 1, 3, 6, 12 months or all time.'],
  ['Does it work on phone and laptop?', 'Yes. Sign in on both with the same account, using email or Google.'],
]

const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-85'
const outline = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border bg-card px-5 text-sm font-semibold transition hover:bg-muted'

/** The style the visitor last picked inside the app, so leaving this page puts it back. */
function savedStyle(): string {
  try { return JSON.parse(localStorage.getItem('money-prefs')!).state.style ?? 'modern' } catch { return 'modern' }
}

function Section({ id, eyebrow, title, hint, children }: { id: string; eyebrow: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 border-t py-16 md:py-24">
      <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">{eyebrow}</p>
      <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-balance md:text-4xl">{title}</h2>
      {hint && <p className="mt-3 max-w-xl text-muted-foreground">{hint}</p>}
      <div className="mt-10">{children}</div>
    </section>
  )
}

export function Landing() {
  const [look, setLook] = useState<string>('minimal')
  const { resolvedTheme, setTheme } = useTheme()

  useLayoutEffect(() => {
    document.documentElement.dataset.style = look
    return () => { document.documentElement.dataset.style = savedStyle() }
  }, [look])

  return (
    <div data-ui="landing" className="mx-auto max-w-6xl px-4 md:px-8">
      <header data-ui="appbar" className="sticky top-0 z-40 -mx-4 flex h-14 items-center gap-4 border-b bg-background/90 px-4 backdrop-blur-md md:-mx-8 md:px-8">
        <Link href="/" className="flex items-center gap-2 font-extrabold"><Logo size={28} />Kanakupaaru</Link>
        <nav className="mx-auto hidden gap-6 text-sm text-muted-foreground md:flex">
          {[['#product', 'Product'], ['#features', 'Features'], ['#calculators', 'Calculators'], ['#looks', 'Looks'], ['#faq', 'FAQ']].map(([href, label]) => <a key={href} href={href} className="hover:text-foreground">{label}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button type="button" aria-label="Switch light or dark" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} className="rounded-full p-2 text-muted-foreground hover:bg-muted">
            <Moon className="size-4 dark:hidden" /><Sun className="hidden size-4 dark:block" />
          </button>
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-muted">Sign in</Link>
          <Link href="/signup" className={cn(primary, 'hidden h-9 px-3.5 sm:inline-flex')}>Get started</Link>
        </div>
      </header>

      <main>
        <div className="py-16 text-center md:py-24">
          <p className="text-sm text-muted-foreground"><i>kanakku paaru</i> · “check the accounts”</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-5xl font-extrabold tracking-tighter text-balance md:text-7xl">Know where every rupee goes.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground text-balance">A quiet personal money tracker for expenses, budgets, bills split with friends and reminders. No clutter, no bank passwords.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className={primary}>Start tracking <ArrowRight className="size-4" /></Link>
            <a href="#product" className={outline}>See it working</a>
          </div>
        </div>

        <div id="product" className="scroll-mt-16 pb-16 md:pb-24">
          <Replica />
        </div>

        <Section id="problems" eyebrow="The problem" title="Money rarely disappears in one big purchase. It leaks in small ones you forget.">
          <ol>
            {PROBLEMS.map(([problem, answer], i) => (
              <li key={problem} className="grid gap-2 border-t py-6 md:grid-cols-[4rem_1fr_1fr] md:gap-8">
                <span className="tnum text-sm text-muted-foreground">0{i + 1}</span>
                <h3 className="text-xl font-bold tracking-tight">{problem}</h3>
                <p className="text-muted-foreground">{answer}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="features" eyebrow="Features" title="Everything you need, and nothing shouting at you.">
          <div className="grid gap-px overflow-hidden border-y bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="bg-background p-6">
                <Icon className="size-5" strokeWidth={1.5} />
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="calculators" eyebrow="Calculators" title="Run your own numbers." hint="The same maths the app uses. Nothing you type here is saved.">
          <Calculators />
        </Section>

        <Section id="looks" eyebrow="Five looks" title="Minimal is how this page is dressed. Pick your own." hint="Choose one to restyle this whole page, dashboard included. Inside the app you set it in Settings, where you can also reorder the menu.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {STYLES.map(s => (
              <button key={s.id} type="button" data-ui="chip" aria-pressed={look === s.id} onClick={() => setLook(s.id)} className="rounded-xl border bg-card p-3 text-left text-card-foreground aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary">
                <span className="mb-3 flex h-12 overflow-hidden rounded-md border">{s.swatch.map(c => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
                <span className="block text-sm font-bold">{s.label}</span>
                <span className="block text-xs text-muted-foreground">{s.hint}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section id="faq" eyebrow="Questions" title="Before you start.">
          <div className="max-w-3xl">
            {FAQ.map(([question, answer]) => (
              <details key={question} className="group border-t py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {question}<Plus className="size-4 shrink-0 transition group-open:rotate-45" />
                </summary>
                <p className="mt-2 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </Section>

        <div className="border-t py-20 text-center md:py-28">
          <h2 className="text-4xl font-extrabold tracking-tighter text-balance md:text-5xl">Your next expense is a good place to start.</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className={primary}>Create your account <ArrowRight className="size-4" /></Link>
            <Link href="/login" className={outline}>I already have one</Link>
          </div>
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t py-6 text-sm text-muted-foreground">
        <span>Kanakupaaru</span>
        <span>Personal finance tracker</span>
      </footer>
    </div>
  )
}
