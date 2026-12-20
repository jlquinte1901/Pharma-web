import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useLogin } from '@/shared/domain/session/api/authMutations'
import { meQueryKey } from '@/shared/domain/session/api/sessionQueries'
import { AuthShell } from '@/areas/portal/components/AuthShell'
import { safeRedirect } from '@/shared/lib/redirect'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const login = useLogin()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const redirect = safeRedirect(searchParams.get('redirect'))

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})

    try {
      const result = await login.mutateAsync({ email, password, remember })

      if (result.status === 'two_factor') {
        navigate(`${routes.twoFactorChallenge}?redirect=${encodeURIComponent(redirect)}`)
        return
      }

      await queryClient.invalidateQueries({ queryKey: meQueryKey })
      navigate(redirect, { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  return (
    <AuthShell
      title="Sign in"
      description="Use your pharmacy owner or staff account."
      footer={
        <>
          <Link className="underline underline-offset-4" to={routes.home}>
            Back to public search
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {fieldErrors.email ? (
            <p className="text-xs text-destructive">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link className="text-xs underline underline-offset-4" to={routes.forgotPassword}>
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {fieldErrors.password ? (
            <p className="text-xs text-destructive">{fieldErrors.password}</p>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          Remember this device
        </label>

        <Button className="w-full" type="submit" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
