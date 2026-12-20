import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useResetPassword } from '@/shared/domain/session/api/authMutations'
import { AuthShell } from '@/areas/portal/components/AuthShell'
import { apiErrorMessage } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const initialEmail = searchParams.get('email') ?? ''
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const reset = useResetPassword()
  const navigate = useNavigate()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    try {
      await reset.mutateAsync({
        token,
        email,
        password,
        password_confirmation: confirmation,
      })
      navigate(routes.login, { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught))
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      description="Your other sessions will be signed out."
      footer={
        <Link className="underline underline-offset-4" to={routes.login}>
          Back to sign in
        </Link>
      }
    >
      {!token ? (
        <Alert variant="destructive">
          <AlertDescription>
            This reset link is missing its token. Request a new link.
          </AlertDescription>
        </Alert>
      ) : (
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password-confirmation">Confirm new password</Label>
            <Input
              id="password-confirmation"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </div>

          <Button className="w-full" type="submit" disabled={reset.isPending}>
            {reset.isPending ? 'Saving…' : 'Save new password'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
