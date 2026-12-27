'use client'
import { useRef, useState, type ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import Link from 'next/link'
import { ChevronLeft, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NotificationBell } from './bell'
import { getInitials } from '@/lib/utils'

/** Full-width screen with an app-style sticky title bar. */
export function Page({ title, subtitle, action, back, children, className }: { title: string; subtitle?: ReactNode; action?: ReactNode; back?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('w-full pb-24 md:pb-4', className)}>
      <header data-ui="appbar" className="sticky top-0 z-30 flex min-h-13 items-center gap-2 border-b bg-background/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-md md:px-4">
        {back && <Link href={back} aria-label="Back" className="-ml-2 rounded-full p-1.5 active:bg-muted"><ChevronLeft className="size-6" /></Link>}
        <div className="min-w-0 flex-1 py-1.5">
          <h1 className="truncate text-lg leading-tight font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
        <NotificationBell className="md:hidden" />
      </header>
      <div className="space-y-3 p-3 md:p-4">{children}</div>
    </div>
  )
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section data-ui="panel" className={cn('rounded-2xl border bg-card px-3 py-2.5 md:rounded-xl', className)}>
      {(title || action) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Btn({ variant = 'primary', className, type = 'button', ...props }: React.ComponentProps<'button'> & { variant?: 'primary' | 'soft' | 'ghost' | 'danger' }) {
  return (
    <button
      data-ui="btn"
      data-variant={variant}
      type={type}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 md:h-9 md:rounded-lg text-sm font-semibold transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4',
        variant === 'primary' && 'bg-primary text-primary-foreground shadow-sm hover:brightness-110',
        variant === 'soft' && 'bg-accent text-accent-foreground hover:brightness-95',
        variant === 'ghost' && 'text-muted-foreground hover:bg-muted hover:text-foreground',
        variant === 'danger' && 'bg-destructive/10 text-destructive hover:bg-destructive/20',
        className,
      )}
      {...props}
    />
  )
}

export function Chip({ active, className, ...props }: React.ComponentProps<'button'> & { active?: boolean }) {
  return (
    <button
      data-ui="chip"
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 md:h-8 text-sm font-medium transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        active ? 'border-primary bg-accent text-accent-foreground ring-1 ring-primary' : 'bg-card hover:border-ring',
        className,
      )}
      {...props}
    />
  )
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div data-ui="segmented" className={cn('flex gap-1 rounded-xl bg-muted p-1', className)}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold whitespace-nowrap transition', value === o.value ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Bottom sheet on phones (drag the top down to close), centred dialog on larger screens. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  const end = () => {
    if (drag > 90) onClose()
    start.current = null
    setDrag(0)
  }
  return (
    <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup data-ui="sheet" style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : undefined} className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-3xl border-t bg-popover text-popover-foreground shadow-2xl transition duration-250 outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[30rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:data-ending-style:-translate-y-[48%] sm:data-ending-style:opacity-0 sm:data-starting-style:-translate-y-[48%] sm:data-starting-style:opacity-0">
          <div
            className="touch-none sm:touch-auto"
            onTouchStart={e => { start.current = e.touches[0].clientY }}
            onTouchMove={e => { if (start.current !== null) setDrag(Math.max(0, e.touches[0].clientY - start.current)) }}
            onTouchEnd={end}
            onTouchCancel={end}
          >
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/30 sm:hidden" />
            <div className="flex items-center justify-between px-4 pt-2 pb-1">
              <Dialog.Title className="text-base font-extrabold">{title}</Dialog.Title>
              <Dialog.Close aria-label="Close" className="rounded-full bg-muted p-1.5 text-muted-foreground"><X className="size-4" /></Dialog.Close>
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground', className)}>
      {getInitials(name)}
    </span>
  )
}

export function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-lg [&_svg]:size-5', className)}>{children}</span>
}

export function Empty({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-4 py-5 text-center">
      <span className="text-3xl">{icon}</span>
      <p className="font-bold">{title}</p>
      {hint && <p className="max-w-xs text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Loading() {
  return (
    <div className="w-full space-y-3 p-3 md:p-4" aria-label="Loading">
      <div className="h-9 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  )
}

export function LoadError({ error }: { error: Error }) {
  return <div className="p-8"><Empty icon="⚠️" title="Couldn't load your data" hint={error.message} action={<Btn onClick={() => location.reload()}>Try again</Btn>} /></div>
}

/** Asks before a destructive action. `children` draws the button that opens the question. */
export function Confirm({ title, message, action, onConfirm, children }: {
  title: string
  message: ReactNode
  action: string
  onConfirm: () => void
  children: (ask: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {children(() => setOpen(true))}
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <p className="mb-4 text-sm text-muted-foreground">{message}</p>
        <div className="flex gap-2">
          <Btn variant="soft" className="flex-1" onClick={() => setOpen(false)}>Cancel</Btn>
          <Btn variant="danger" className="flex-1" onClick={() => { setOpen(false); onConfirm() }}>{action}</Btn>
        </div>
      </Modal>
    </>
  )
}
