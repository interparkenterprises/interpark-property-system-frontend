'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock3,
  FileText,
  Home,
  Menu,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  WalletCards,
  X,
} from 'lucide-react'
import { AuthBackground, AuthLogo } from '@/components/auth/AuthShell'
import { buttonStyles } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const navigation = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#lifecycle' },
  { label: 'Why InterPark', href: '#why' },
] as const

const highlights: { icon: LucideIcon; value: string; description: string }[] = [
  { icon: Building2, value: 'Unified dashboard', description: 'Every property, unit and tenant in one workspace.' },
  { icon: Smartphone, value: 'Any device', description: 'Responsive access from phone, tablet or desktop.' },
  { icon: ShieldCheck, value: 'Role-based', description: 'Granular access control for every team member.' },
  { icon: FileText, value: 'PDF-ready', description: 'Statements, arrears and payment reports prepared to share.' },
]

const features: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Building2,
    title: 'Property Portfolio',
    description: 'Every property in one register — landlord, location, land reference, usage type and settlement bank details.',
  },
  {
    icon: Home,
    title: 'Units & Occupancy',
    description: 'Track units by type, floor, size, bedrooms and rent, so vacant and occupied space is visible at a glance.',
  },
  {
    icon: Users,
    title: 'Tenant Management',
    description: 'Centralise tenant records, contacts, KRA PINs and move-out history — no more scattered files or lost contacts.',
  },
  {
    icon: FileText,
    title: 'Leases & Agreements',
    description: 'Capture rent, term and rent start dates, deposits, escalation frequency and payment policy against each tenant.',
  },
  {
    icon: ReceiptText,
    title: 'Invoicing & Billing',
    description: 'Generate rent, service charge and VAT invoices on the payment policy you set — monthly, quarterly or annually.',
  },
  {
    icon: WalletCards,
    title: 'Payment Tracking',
    description: 'Record every payment received, flag partial payments, and surface arrears while they are still small.',
  },
  {
    icon: BarChart3,
    title: 'Reports & Statements',
    description: 'Tenant statements, arrears and payment histories, exportable as clean PDFs for landlords and accountants.',
  },
  {
    icon: TrendingUp,
    title: 'Analytics & Insights',
    description: 'Date-filtered dashboards — month, quarter, year or custom range — showing collections, occupancy and arrears trends.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure, Role-Based Access',
    description: 'Give managers, agents and landlords scoped permissions per property, with an audit trail of who changed what.',
  },
]

const lifecycle = [
  { step: '01', title: 'Property', description: 'Register the property, landlord and bank details.' },
  { step: '02', title: 'Units', description: 'Add units with type, size, rent and status.' },
  { step: '03', title: 'Tenant', description: 'Capture contacts, KRA PIN, deposit and lease terms.' },
  { step: '04', title: 'Lease', description: 'Set rent, start dates, escalation and payment policy.' },
  { step: '05', title: 'Invoice', description: 'Generate rent, service charge and VAT invoices.' },
  { step: '06', title: 'Payment', description: 'Record and reconcile every payment received.' },
  { step: '07', title: 'Reports', description: 'Produce statements, arrears and exports in one click.' },
] as const

const benefits = [
  'See arrears the moment they appear, not at month end',
  'One source of truth for every property, unit and tenant',
  'Invoices generated consistently on each payment policy',
  'Audit-ready payment history you can hand to a landlord or accountant',
  'Demand letters and notices raised straight from the tenant record',
  'Secure, role-based access for managers, agents and landlords',
] as const

const sectionWidth = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8'

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div id="top" className="min-h-dvh bg-background text-foreground">
      <AuthBackground className="min-h-dvh">
        <div className="relative z-10 flex min-h-dvh flex-col">
          <header className="border-b border-white/50 bg-card/78 backdrop-blur-md dark:border-white/10 dark:bg-card/78">
            <nav aria-label="Main navigation" className={cn(sectionWidth, 'flex min-h-18 items-center justify-between gap-5 pr-16 sm:pr-20 lg:px-8')}>
              <Link href="/" aria-label="InterPark homepage" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <AuthLogo className="h-11 w-42 sm:w-44" />
              </Link>

              <ul className="hidden items-center gap-7 lg:flex">
                {navigation.map((item) => (
                  <li key={item.href}>
                    <a className="rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={item.href}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>

              <div className="hidden items-center gap-2 lg:flex">
                <Link href="/login" className={buttonStyles({ variant: 'ghost' })}>Login</Link>
                <Link href="/register" className={buttonStyles({ variant: 'default' })}>Create Account</Link>
              </div>

              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="homepage-mobile-navigation"
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className={buttonStyles({ variant: 'outline', size: 'icon', className: 'lg:hidden' })}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
              </button>
            </nav>

            {menuOpen && (
              <div id="homepage-mobile-navigation" className="border-t border-border bg-card/96 px-4 py-4 shadow-md backdrop-blur-md lg:hidden">
                <div className="mx-auto flex max-w-6xl flex-col gap-1">
                  {navigation.map((item) => (
                    <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {item.label}
                    </a>
                  ))}
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-4">
                    <Link href="/login" className={buttonStyles({ variant: 'outline', className: 'w-full' })}>Login</Link>
                    <Link href="/register" className={buttonStyles({ className: 'w-full' })}>Create Account</Link>
                  </div>
                </div>
              </div>
            )}
          </header>

          <div className={cn(sectionWidth, 'flex flex-1 flex-col justify-center py-12 sm:py-16 lg:py-20')}>
            <section className="mx-auto max-w-3xl text-center" aria-labelledby="homepage-title">
              <span className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Property management, connected
              </span>
              <h1 id="homepage-title" className="mt-5 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                InterPark Enterprises Limited
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
                Run your entire property portfolio from one dashboard — tenants, leases, invoices, payments, arrears and reports. No spreadsheets. No guesswork. No lost rent.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/login" className={buttonStyles({ size: 'lg', className: 'group h-12 w-full px-7 text-base sm:w-auto' })}>
                  Login to Dashboard
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link href="/register" className={buttonStyles({ variant: 'outline', size: 'lg', className: 'h-12 w-full bg-background/75 px-7 text-base backdrop-blur-sm sm:w-auto' })}>
                  Create Account
                </Link>
              </div>
              <ul className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground" aria-label="Platform qualities">
                <li className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-primary" aria-hidden="true" />Secure access</li>
                <li className="inline-flex items-center gap-2"><Clock3 className="size-4 text-primary" aria-hidden="true" />Real-time updates</li>
                <li className="inline-flex items-center gap-2"><BarChart3 className="size-4 text-primary" aria-hidden="true" />Built-in analytics</li>
              </ul>
            </section>

            <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4" aria-label="Platform highlights">
              {highlights.map(({ icon: Icon, value, description }) => (
                <Card key={value} className="border-white/60 bg-card/84 shadow-md backdrop-blur-md dark:border-white/10 dark:bg-card/84">
                  <CardHeader className="gap-3 pb-2">
                    <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></div>
                    <CardTitle>{value}</CardTitle>
                  </CardHeader>
                  <CardContent><p className="text-sm leading-5 text-muted-foreground">{description}</p></CardContent>
                </Card>
              ))}
            </section>
          </div>
        </div>
      </AuthBackground>

      <main>
        <section id="features" className="scroll-mt-20 py-18 sm:py-24">
          <div className={sectionWidth}>
            <SectionHeading eyebrow="Capabilities" title="Everything you need, in one place" description="From the first tenancy agreement to the final statement, the full property management lifecycle stays connected." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, description }) => (
                <Card key={title} className="h-full transition-colors hover:border-primary/35">
                  <CardHeader>
                    <div className="mb-2 flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-6" aria-hidden="true" /></div>
                    <CardTitle className="text-lg">{title}</CardTitle>
                  </CardHeader>
                  <CardContent><p className="text-sm leading-6 text-muted-foreground">{description}</p></CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="lifecycle" className="scroll-mt-20 border-y border-border bg-muted/35 py-18 sm:py-24">
          <div className={sectionWidth}>
            <SectionHeading eyebrow="How it works" title="One connected record, end to end" description="Every stage builds on the last, so the data you enter once keeps working throughout the tenancy." />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {lifecycle.map((item) => (
                <li key={item.step} className="rounded-lg border border-border bg-card p-5 shadow-xs">
                  <span className="text-xs font-bold tracking-[0.16em] text-primary">STEP {item.step}</span>
                  <h3 className="mt-2 font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-5 text-muted-foreground">{item.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="why" className="scroll-mt-20 py-18 sm:py-24">
          <div className={sectionWidth}>
            <div className="grid items-start gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Why InterPark</span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Built around the work property teams do every day</h2>
                <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">Keep operational records, collections and reporting aligned, with the right information available to the right people.</p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-3 rounded-lg border border-border bg-card p-4 text-sm leading-6 text-foreground shadow-xs">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="border-y border-primary/15 bg-primary/8 py-16 sm:py-20" aria-labelledby="homepage-cta-title">
          <div className={cn(sectionWidth, 'text-center')}>
            <h2 id="homepage-cta-title" className="text-3xl font-bold tracking-tight text-foreground">Ready to take control of your portfolio?</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">Sign in to your dashboard, or create an account to get started.</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/login" className={buttonStyles({ size: 'lg', className: 'h-11 w-full px-7 sm:w-auto' })}>Login</Link>
              <Link href="/register" className={buttonStyles({ variant: 'outline', size: 'lg', className: 'h-11 w-full bg-background px-7 sm:w-auto' })}>Create Account</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-card">
        <div className={cn(sectionWidth, 'py-12')}>
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <div>
              <Link href="/" aria-label="InterPark homepage" className="inline-block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <AuthLogo />
              </Link>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">A property management platform for landlords, managers and agents, keeping rent collection, tenant records and reporting in one reliable place.</p>
            </div>
            <FooterLinks title="Explore" links={navigation} />
            <FooterLinks title="Get started" links={[{ label: 'Login to Dashboard', href: '/login' }, { label: 'Create Account', href: '/register' }, { label: 'Back to top', href: '#top' }]} />
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} InterPark Enterprises Limited. All rights reserved.</p>
            <p>Nairobi, Kenya</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
      <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{eyebrow}</span>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h2>
      <p className="mt-4 text-base leading-7 text-muted-foreground">{description}</p>
    </div>
  )
}

function FooterLinks({ title, links }: { title: string; links: readonly { label: string; href: string }[] }) {
  return (
    <nav aria-label={`${title} links`}>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="rounded-sm text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{link.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
