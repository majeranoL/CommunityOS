import { SiteMark, useSiteName } from '@/features/branding/site-identity'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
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
    <div className="flex min-h-screen flex-col bg-muted/40 lg:flex-row">
      <section className="flex flex-col items-center gap-2 px-4 pb-6 pt-10 text-center lg:w-1/2 lg:items-start lg:justify-center lg:gap-6 lg:bg-primary lg:p-16 lg:text-left lg:text-primary-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground lg:bg-primary-foreground lg:text-primary">
          <SiteMark />
        </div>
        <div className="lg:space-y-3">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-4xl">{siteName}</h1>
          <p className="text-sm text-muted-foreground lg:text-lg lg:text-primary-foreground/80">
            Sign in to manage your community
          </p>
        </div>
        <ul className="hidden space-y-3 lg:block">
          {['Pay your dues', 'See announcements', 'Send requests'].map((point) => (
            <li key={point} className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-1 items-start justify-center px-4 pb-10 lg:items-center lg:p-16">
      <div className="w-full max-w-sm space-y-6">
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
      </div>
      </div>
    </div>
  )
}
