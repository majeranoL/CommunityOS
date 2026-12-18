import { Navigate } from 'react-router-dom'
import { useInstallState } from '@/features/get-started/hooks/use-install-state'
import type { CSSProperties } from 'react'
import { SiteMark, useSiteIdentity, useSiteName } from '@/features/branding/site-identity'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  Palette,
  FileText,
  Landmark,
  Megaphone,
  PawPrint,
  ScanLine,
  ShieldCheck,
  FileSpreadsheet,
  Plus,
  Stamp,
  Users,
  Wrench,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth-store'
import { usePageTitle } from '@/lib/use-page-title'

const TASKS = [
  {
    icon: Building2,
    title: 'Reserve the clubhouse',
    resident: 'Check the calendar, pick an available time and send a reservation request.',
    officer: 'Review requests against the facility schedule and approve bookings.',
  },
  {
    icon: Landmark,
    title: 'Keep track of dues',
    resident: 'Check household assessments and review past payments.',
    officer: 'Issue monthly dues, record payments and check which households still have a balance.',
  },
  {
    icon: ClipboardList,
    title: 'Report a maintenance issue',
    resident: 'Report a broken streetlight and follow the status of your request.',
    officer: 'Assign the repair, update the request and mark it resolved when the work is done.',
  },
  {
    icon: Megaphone,
    title: 'Organize a neighborhood meeting',
    resident: 'Read the announcement, RSVP to the event and vote in community polls.',
    officer: 'Post the meeting details, track attendance responses and run a poll.',
  },
  {
    icon: Users,
    title: 'Register a household',
    resident: 'Register as an owner or renter and link your account to your unit.',
    officer: 'Verify residents, manage household members and keep occupancy records up to date.',
  },
]

const EXTENDED_FEATURES = [
  {
    icon: BarChart3,
    title: 'Financial reports',
    description: 'Review income and export reports.',
  },
  {
    icon: ScanLine,
    title: 'Visitor & gate management',
    description: 'QR passes, check-in/out, and guest verification.',
  },
  {
    icon: Wrench,
    title: 'Staff management',
    description: 'Track security, maintenance, and cleaning staff.',
  },
  {
    icon: FileText,
    title: 'Documents & records',
    description: 'Keep association documents together.',
  },
  {
    icon: Bell,
    title: 'Notifications',
    description: 'Read community updates in your inbox.',
  },
  {
    icon: ShieldCheck,
    title: 'Audit logging',
    description: 'Review recorded changes and who made them.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Import & export',
    description: 'Move records using CSV or Excel files.',
  },
  {
    icon: Palette,
    title: 'Community branding',
    description: 'Use your association’s logo and colors.',
  },
  {
    icon: Users,
    title: 'Role-based access',
    description: 'Choose what each role can view and edit.',
  },
]

const OPTIONAL_FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Household standing',
    description:
      'Compute household standing from payment records. Generate QR verification passes for the gate. Restrict facility reservations for delinquent households.',
  },
  {
    icon: PawPrint,
    title: 'Pet Registration',
    description:
      'Register pets by species with photo, microchip, and vaccination certificates. Approve or auto-verify registrations linked to households.',
  },
  {
    icon: Stamp,
    title: 'Vehicle Stickers',
    description:
      'Issue and manage parking stickers with verification, renewal, expiry tracking, and associated fees.',
  },
]

function Neighborhood() {
  return (
    <svg aria-hidden="true" className="w-full" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" fill="none">
      <defs>
        <g id="hoa-home">
          <path fill="#fff5db" d="M0 0h140v84H0z"/>
          <path fill="#e7c7a1" d="M0 0h140v10H0z"/>
          <path fill="#bd6045" d="M-10 3l28-46h104l28 46z"/>
          <path fill="#fae3bc" d="M0 3l39-42L78 3v81H0z"/>
          <path stroke="#874839" strokeWidth="7" strokeLinejoin="round" d="M-6 6l45-48L83 6"/>
          <path fill="#235653" d="M25 84V38a14 14 0 0 1 28 0v46m38-60h33v36H91z"/>
          <path stroke="#fff4d7" strokeWidth="3" d="M107 23v39M90 41h35"/>
          <circle cx="46" cy="56" r="2" fill="#ffcc78"/>
        </g>
        <g id="hoa-tree">
          <ellipse cy="-56" rx="27" ry="56" fill="currentColor"/>
          <path stroke="#18483e" strokeWidth="4" strokeLinecap="round" d="M0 12v-88m0 46l16-23M0-48l-12-14"/>
        </g>
      </defs>
      <circle cx="427" cy="96" r="62" fill="#ffd18a"/>
      <path stroke="#48796d" strokeWidth="3" strokeLinecap="round" d="M245 67q10 0 15 9 4-9 15-9m8-22q7 0 11 6 4-6 11-6"/>
      <path fill="#b4d7bf" d="M0 300Q145 98 315 138T600 75v225"/>
      <path fill="#7bb39a" d="M0 300Q160 120 327 192Q505 92 600 157v143"/>
      <use href="#hoa-tree" transform="translate(168 234) scale(.84)" color="#41866e"/>
      <use href="#hoa-home" transform="translate(193 167) scale(.83)"/>
      <use href="#hoa-tree" transform="translate(470 216) scale(1.25)" color="#40896f"/>
      <use href="#hoa-home" transform="translate(307 135) scale(1.22)"/>
      <use href="#hoa-home" transform="translate(512 166) scale(.86)"/>
      <path fill="#97bf7e" d="M0 300q140-119 298-67T600 185v115"/>
      <path fill="#ffe0af" d="M338 237h33q-20 12 14 22t46 41h-84q34-20-3-33t-6-30"/>
      <use href="#hoa-tree" transform="translate(291 247) scale(1.36)" color="#216952"/>
      <use href="#hoa-tree" transform="translate(514 251) scale(1.52)" color="#1d604e"/>
      <path fill="#195144" d="M0 300q50-37 107-30 27-58 81-14 45-37 71 9 43-15 71 35m92 0q4-41 50-32 18-43 57-18 41-80 71-41v91"/>
    </svg>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore(
    (state) => state.status === 'authenticated',
  )

  const site = useSiteIdentity()
  const siteName = useSiteName()
  const { data: installState } = useInstallState()
  usePageTitle('HOA management')
  if (!isAuthenticated && (installState === 'ready' || installState === 'disabled')) return <Navigate to="/get-started" replace />

  return (
    <div style={{ '--primary': site?.primaryColor || undefined, '--accent': site?.accentColor || undefined } as CSSProperties} className="flex min-h-screen flex-col bg-background text-foreground
      [--background:#fcfaf3] [--foreground:#153f34] [--primary:#13634e] [--primary-foreground:white]
      [--muted:#dceadf] [--muted-foreground:#50665c] [--border:#d8e3da] [--ring:#21735d]
      [--accent:#e0efe5] [--accent-foreground:#154735] [--card-foreground:#153f34]
      dark:[--background:#10261f] dark:[--foreground:#f6f4e8] dark:[--primary:#92dfbc]
      dark:[--primary-foreground:#10261f] dark:[--muted:#26473c] dark:[--muted-foreground:#bdd0c7]
      dark:[--border:#335347] dark:[--card:#193229] dark:[--card-foreground:#f6f4e8]
      dark:[--accent:#254c40] dark:[--accent-foreground:white]
      [&_section]:scroll-mt-20 [&_h2]:font-serif [&_h2]:font-medium [&_h2]:text-4xl
      [&_button]:rounded-full [&_button]:cursor-pointer">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              {site?.logoUrl ? <SiteMark /> : <Building2 aria-hidden="true" className="size-5" />}
            </div>
            <span className="text-lg font-bold tracking-tight">{siteName}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
            <a href="#features" className="hover:text-foreground">
              How it works
            </a>
            <a href="#addons" className="hover:text-foreground">
              Modules
            </a>

            <a href="https://github.com/majeranoL/CommunityOS" className="hover:text-foreground">
              Source code
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Button size="sm" onClick={() => navigate('/app/dashboard')}>
                Dashboard
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/login')}
                >
                  Sign in
                </Button>
                <Button className="hidden sm:inline-flex" size="sm" onClick={() => navigate('/register')}>
                  Join your HOA
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ===================== HERO ===================== */}
        <section className="mx-auto grid max-w-6xl items-center gap-9 px-5 py-12 lg:grid-cols-2 lg:gap-4 lg:py-20">
          <div>
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="h-px w-8 bg-current" />
              {site?.displayName || 'Open source for Philippine HOAs'}
            </p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.02] tracking-[-0.045em] sm:text-7xl">
              Your HOA, <br />
              <em className="text-primary">close to home.</em>
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              {site?.siteDescription || 'Residents can request the clubhouse or report a broken streetlight. Officers can review requests, track dues and share updates.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Button size="lg" onClick={() => navigate(isAuthenticated ? '/app/dashboard' : '/register')}>
                {isAuthenticated ? 'Open dashboard' : 'Join your HOA'}
                <ArrowRight aria-hidden="true" />
              </Button>
              <a href="#features" className="text-sm font-semibold underline decoration-primary/40 underline-offset-4 hover:decoration-primary">
                Explore tasks
              </a>
            </div>

          </div>
          <div className="overflow-hidden rounded-t-[50%_85%] rounded-b-3xl bg-gradient-to-b from-[#c7e5dc] to-[#fff2cf] pt-[12%] dark:brightness-85">
            <Neighborhood />
          </div>
        </section>

        <section id="features" className="border-y bg-muted/45">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 lg:grid-cols-[2fr_3fr] lg:py-20">
            <div>
              <h2 className="max-w-sm tracking-tight">How it works</h2>
              <p className="mt-4 max-w-xs leading-relaxed text-muted-foreground">
                Pick a task to see how residents and HOA officers work together.
              </p>
            </div>
            <div className="divide-y border-y">
              {TASKS.map(({ icon: Icon, title, resident, officer }, index) => (
                <details key={title} open={index === 0} className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-4 py-5 font-semibold hover:text-primary focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    {title}
                    <Plus aria-hidden="true" className="ml-auto size-5 shrink-0 group-open:rotate-45 motion-safe:transition-transform" />
                  </summary>
                  <dl className="grid gap-5 pb-6 text-sm leading-relaxed sm:grid-cols-2 sm:pl-9">
                    <div>
                      <dt className="font-semibold text-primary">Residents</dt>
                      <dd className="mt-1 text-muted-foreground">{resident}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-primary">HOA officers</dt>
                      <dd className="mt-1 text-muted-foreground">{officer}</dd>
                    </div>
                  </dl>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="tracking-tight">Inside the HOA office</h2>
          <div className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {EXTENDED_FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex gap-4 border-t py-5">
                <Icon aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="addons" className="bg-[#154c3d] text-white">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h2 className="tracking-tight">Optional modules</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {OPTIONAL_FEATURES.map(({ icon: Icon, title, description }) => (
                <div key={title} className="border-t border-white/25 pt-6">
                  <Icon aria-hidden="true" className="mb-4 size-6 text-[#ffe0ac]" />
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/85">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground lg:flex-row">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span>{siteName}</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-foreground">
              Join your HOA
            </Link>
          </div>
          <a href="https://github.com/majeranoL/CommunityOS/blob/main/LICENSE">MIT License</a>
        </div>
      </footer>
    </div>
  )
}
