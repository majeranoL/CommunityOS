import { SiteMark, useSiteName } from '@/features/branding/site-identity'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { Megaphone, MessageSquareWarning, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { useLogin } from '@/features/auth/hooks/use-auth'
import { loginSchema, type LoginValues } from '@/features/auth/validation/register'
import { usePageTitle } from '@/lib/use-page-title'

// Same icons as these sections use in the app's sidebar.
const POINTS = [
  { icon: Wallet, text: 'Pay dues' },
  { icon: Megaphone, text: 'See announcements' },
  { icon: MessageSquareWarning, text: 'Send requests' },
]

export default function LoginPage() {
  const login = useLogin()

  const siteName = useSiteName()
  usePageTitle('Sign in')

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = (values: LoginValues) => {
    login.mutate({ email: values.email, password: values.password })
  }

  return (
    <div className="flex min-h-screen flex-col bg-background lg:grid lg:grid-cols-2">
      <header className="border-b bg-muted px-4 py-8 lg:flex lg:items-center lg:justify-center lg:border-r lg:border-b-0 lg:p-12">
        <div className="mx-auto w-full max-w-sm lg:mx-0 lg:max-w-md">
          <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
              <SiteMark />
            </div>
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words lg:max-w-full lg:text-5xl">
              {siteName}
            </h1>
          </div>
          <p className="mt-3 text-foreground/75 lg:mt-4 lg:text-xl">
            Everything your HOA handles, online.
          </p>
          <ul className="mt-10 hidden divide-y border-y lg:block">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4 py-4 text-lg font-medium">
                <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </header>

      <main className="mx-auto w-[calc(100%-2rem)] max-w-sm space-y-6 py-8 lg:self-center">
        <Card>
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>Enter your credentials to continue.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          autoComplete="email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex w-full items-center justify-between">
                        Password
                        <Link
                          to="/forgot-password"
                          className="text-xs font-normal text-muted-foreground hover:text-primary hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </FormLabel>
                      <FormControl>
                        <PasswordInput
                          placeholder="••••••••"
                          autoComplete="current-password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={login.isPending}>
                  {login.isPending ? 'Signing in…' : 'Sign in'}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          New to your community?{' '}
          <Link to="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </main>
    </div>
  )
}
