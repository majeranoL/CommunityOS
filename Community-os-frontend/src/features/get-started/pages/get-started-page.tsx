import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSignupHoa } from '../hooks/use-signup-hoa'
import { useInstallState } from '../hooks/use-install-state'
import { verifySetupKey, type SetupModule } from '../services/get-started'
import {
  getStartedSchema,
  type GetStartedValues,
} from '../validation/get-started'
import { usePageTitle } from '@/lib/use-page-title'
import { apiErrorMessage } from '@/lib/api'

type Key = keyof GetStartedValues
const steps = [
  {
    name: 'Server readiness',
    help: 'Use the installation key generated on your server. It is not your account password.',
    fields: ['setupKey'],
  },
  {
    name: 'HOA details',
    help: 'Identify the association that will use this installation.',
    fields: ['displayName', 'email', 'address', 'contactNumber', 'description'],
  },
  {
    name: 'Appearance',
    help: 'Choose a name and public images. Leave fields blank for the CommunityOS defaults.',
    fields: [
      'siteName',
      'siteDescription',
      'logoUrl',
      'faviconUrl',
      'primaryColor',
      'accentColor',
    ],
  },
  {
    name: 'Optional modules',
    help: 'Core features stay on. You can change these optional services in Settings later.',
    fields: ['optionalModuleCodes'],
  },
  {
    name: 'President account',
    help: 'The President signs in with the HOA email. A household is only created if you enter home details.',
    fields: [
      'firstName',
      'lastName',
      'phoneNumber',
      'password',
      'confirmPassword',
      'block',
      'lot',
      'unit',
      'homeAddress',
    ],
  },
  {
    name: 'Review and launch',
    help: 'Check these details before creating your HOA. Nothing has been saved yet.',
    fields: [],
  },
] satisfies { name: string; help: string; fields: Key[] }[]

export default function GetStartedPage() {
  usePageTitle('Set up your HOA')
  const status = useInstallState()
  if (status.isPending || status.isError || status.data === 'disabled') {
    return (
      <main
        className="mx-auto max-w-lg space-y-4 px-5 py-16"
        aria-live="polite"
      >
        <h1 className="text-2xl font-semibold">Installation status</h1>
        {status.isPending ? (
          <p>Checking this installation…</p>
        ) : status.isError ? (
          <>
            <p>
              Could not reach the API. Check that the server is running, then
              retry.
            </p>
            <Button onClick={() => void status.refetch()}>Retry</Button>
          </>
        ) : (
          <>
            <p>
              Setup is disabled. Ask the server administrator to configure the
              installation key and restart the API.
            </p>
            <Link className="underline" to="/login">
              Go to sign in
            </Link>
          </>
        )}
      </main>
    )
  }
  if (status.data === 'installed') return <Navigate to="/login" replace />
  return <SetupWizard refreshStatus={() => void status.refetch()} />
}

function SetupWizard({ refreshStatus }: { refreshStatus: () => void }) {
  const signup = useSignupHoa()
  const [step, setStep] = useState(0)
  const [modules, setModules] = useState<SetupModule[]>([])
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const busy = useRef(false)
  const form = useForm<GetStartedValues>({
    resolver: zodResolver(getStartedSchema),
    shouldUnregister: false,
    defaultValues: {
      setupKey: '',
      displayName: '',
      email: '',
      description: '',
      address: '',
      contactNumber: '',
      siteName: '',
      siteDescription: '',
      logoUrl: '',
      faviconUrl: '',
      primaryColor: '',
      accentColor: '',
      optionalModuleCodes: [],
      firstName: '',
      lastName: '',
      phoneNumber: '',
      password: '',
      confirmPassword: '',
      block: '',
      lot: '',
      unit: '',
      homeAddress: '',
    },
  })
  const v = useWatch({ control: form.control })
  const selected = v.optionalModuleCodes || []
  const last = step === steps.length - 1
  useEffect(() => {
    heading.current?.focus()
  }, [step])

  const advance = async () => {
    if (busy.current || signup.isPending) return
    busy.current = true
    setError('')
    try {
      if (!(await form.trigger(steps[step].fields, { shouldFocus: true })))
        return
      if (step === 0) {
        setChecking(true)
        setModules(await verifySetupKey(form.getValues('setupKey')))
      }
      if (step === 3) {
        const missing = modules
          .filter((m) => selected.includes(m.code))
          .flatMap((m) => m.dependencies)
          .find(
            (code) =>
              modules.some((m) => m.code === code) && !selected.includes(code),
          )
        if (missing) {
          setError(
            'Also select the required module: ' +
              (modules.find((m) => m.code === missing)?.name || missing),
          )
          return
        }
      }
      setStep((n) => Math.min(n + 1, steps.length - 1))
    } catch (e) {
      setError(
        apiErrorMessage(
          e,
          'Could not verify the key. Check the installation and try again.',
        ),
      )
      refreshStatus()
    } finally {
      busy.current = false
      setChecking(false)
    }
  }
  const launch = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(
      async (x) => {
        if (!last || busy.current) return
        busy.current = true
        setError('')
        try {
          await signup.mutateAsync({
            setupKey: x.setupKey,
            displayName: x.displayName,
            email: x.email,
            address: x.address,
            description: x.description || undefined,
            contactNumber: x.contactNumber || undefined,
            branding: {
              siteName: x.siteName,
              siteDescription: x.siteDescription,
              logoUrl: x.logoUrl,
              faviconUrl: x.faviconUrl,
              primaryColor: x.primaryColor,
              accentColor: x.accentColor,
            },
            optionalModuleCodes: x.optionalModuleCodes || [],
            owner: {
              firstName: x.firstName,
              lastName: x.lastName,
              password: x.password,
              phoneNumber: x.phoneNumber || undefined,
              block: x.block || undefined,
              lot: x.lot || undefined,
              unit: x.unit || undefined,
              address: x.homeAddress || undefined,
            },
          })
        } catch (e) {
          setError(apiErrorMessage(e, 'Could not finish setup.'))
          refreshStatus()
        } finally {
          busy.current = false
        }
      },
      (errors) => {
        const next = steps.findIndex((s) => s.fields.some((k) => errors[k]))
        if (next >= 0) setStep(next)
        setError('Check the highlighted fields before continuing.')
      },
    )(event)

  const field = (
    k: Exclude<Key, 'optionalModuleCodes'>,
    label: string,
    auto = 'off',
    type = 'text',
    placeholder?: string,
  ) => {
    const message = form.formState.errors[k]?.message
    return (
      <div className="min-w-0 space-y-2" key={k}>
        <Label htmlFor={'setup-' + k}>{label}</Label>
        <Input
          id={'setup-' + k}
          type={type}
          autoComplete={auto}
          placeholder={placeholder}
          {...form.register(k)}
          aria-invalid={!!message}
          aria-describedby={message ? 'err-' + k : undefined}
        />
        {message && (
          <p id={'err-' + k} className="text-sm text-destructive" role="alert">
            {message}
          </p>
        )}
      </div>
    )
  }
  const pairs = [
    ['Association', v.displayName],
    ['Address', v.address],
    ['Sign-in email', v.email],
    ['President', [v.firstName, v.lastName].join(' ')],
    ['Website', v.siteName || 'CommunityOS'],
    ['Description', v.siteDescription || 'Default'],
    ['Logo', v.logoUrl || 'Default'],
    ['Favicon', v.faviconUrl || 'Default'],
    [
      'Colors',
      [v.primaryColor || 'Default', v.accentColor || 'Default'].join(' / '),
    ],
    [
      'Optional modules',
      modules
        .filter((m) => selected.includes(m.code))
        .map((m) => m.name)
        .join(', ') || 'None',
    ],
  ]

  return (
    <main className="min-h-screen bg-muted/40 px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary p-3 text-primary-foreground">
            <Building2 aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Installation
            </p>
            <h1 className="text-2xl font-semibold">Set up your HOA</h1>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Step {step + 1} of {steps.length}
        </p>
        <div className="grid grid-cols-6 gap-1" aria-hidden="true">
          {steps.map((s, i) => (
            <div
              key={s.name}
              className={
                'h-1 rounded ' + (i <= step ? 'bg-primary' : 'bg-border')
              }
            />
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 ref={heading} tabIndex={-1} className="outline-none">
                {steps[step].name}
              </h2>
            </CardTitle>
            <p className="text-sm text-muted-foreground">{steps[step].help}</p>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                if (last) void launch(e)
                else void advance()
              }}
              className="space-y-5"
            >
              {step === 0 && (
                <>
                  <p className="rounded-md bg-muted p-3 text-sm">
                    Database connected. No HOA has been configured.
                  </p>
                  {field('setupKey', 'Installation key', 'off', 'password')}
                </>
              )}
              {step === 1 && (
                <>
                  {field('displayName', 'Community name', 'organization')}
                  {field('address', 'Community address', 'street-address')}
                  {field(
                    'email',
                    'HOA email (President sign-in)',
                    'email',
                    'email',
                  )}
                  {field(
                    'contactNumber',
                    'Contact number (optional)',
                    'tel',
                    'tel',
                  )}
                  {field('description', 'About the association (optional)')}
                </>
              )}
              {step === 2 && (
                <>
                  {field(
                    'siteName',
                    'Website name',
                    'off',
                    'text',
                    'CommunityOS',
                  )}
                  {field('siteDescription', 'Site description')}
                  {field(
                    'logoUrl',
                    'Public logo URL or path',
                    'off',
                    'text',
                    '/logo.png',
                  )}
                  {field(
                    'faviconUrl',
                    'Public favicon URL or path',
                    'off',
                    'text',
                    '/favicon.svg',
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {field(
                      'primaryColor',
                      'Primary color',
                      'off',
                      'text',
                      '#13634e',
                    )}
                    {field(
                      'accentColor',
                      'Accent color',
                      'off',
                      'text',
                      '#e0efe5',
                    )}
                  </div>
                </>
              )}
              {step === 3 && (
                <fieldset className="space-y-2">
                  <legend className="sr-only">Enable optional modules</legend>
                  {!modules.length && (
                    <p>
                      No optional modules are available. You can continue with
                      core services.
                    </p>
                  )}
                  {modules.map((m) => (
                    <label
                      key={m.code}
                      className="flex cursor-pointer items-start gap-3 rounded-md border p-3"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(m.code)}
                        onChange={(e) =>
                          form.setValue(
                            'optionalModuleCodes',
                            e.target.checked
                              ? [...selected, m.code]
                              : selected.filter((x) => x !== m.code),
                          )
                        }
                        className="mt-1"
                      />
                      <span>
                        <span className="block font-medium">{m.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {m.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
              {step === 4 && (
                <>
                  <p className="text-sm text-muted-foreground break-words">
                    Sign-in email: {v.email}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {field('firstName', 'First name', 'given-name')}
                    {field('lastName', 'Last name', 'family-name')}
                  </div>
                  {field(
                    'phoneNumber',
                    'President phone (optional)',
                    'tel',
                    'tel',
                  )}
                  {field('password', 'Password', 'new-password', 'password')}
                  {field(
                    'confirmPassword',
                    'Confirm password',
                    'new-password',
                    'password',
                  )}
                  <details className="rounded-lg border p-4">
                    <summary className="cursor-pointer">
                      Link a household (optional)
                    </summary>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {field('block', 'Block')}
                      {field('lot', 'Lot')}
                      {field('unit', 'Unit')}
                      {field('homeAddress', 'Home address')}
                    </div>
                  </details>
                </>
              )}
              {last && (
                <dl className="divide-y">
                  {pairs.map(([key, value]) => (
                    <div
                      key={key}
                      className="grid gap-1 py-2 sm:grid-cols-[9rem_1fr]"
                    >
                      <dt className="text-sm text-muted-foreground">{key}</dt>
                      <dd className="break-words text-sm font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between gap-3 border-t pt-4">
                {step > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={checking || signup.isPending}
                    onClick={() => {
                      setError('')
                      setStep((n) => n - 1)
                    }}
                  >
                    <ArrowLeft />
                    Back
                  </Button>
                ) : (
                  <Link to="/login" className="text-sm underline">
                    Sign in
                  </Link>
                )}
                <Button type="submit" disabled={checking || signup.isPending}>
                  {checking
                    ? 'Checking…'
                    : signup.isPending
                      ? 'Creating…'
                      : last
                        ? 'Create community'
                        : step === 0
                          ? 'Verify key'
                          : 'Continue'}
                  {!last && <ArrowRight />}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
