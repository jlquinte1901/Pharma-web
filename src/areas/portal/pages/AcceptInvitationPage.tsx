import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAcceptInvitation } from '@/shared/domain/session/api/authMutations'
import { AuthShell } from '@/areas/portal/components/AuthShell'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams()
  const params = useParams()
  const token = params.token ?? searchParams.get('token') ?? ''
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const accept = useAcceptInvitation()
  const navigate = useNavigate()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})

    try {
      await accept.mutateAsync({
        token,
        name,
        password,
        password_confirmation: confirmation,
      })
      navigate(routes.tenant, { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  return (
    <AuthShell
      title="Accept your invitation"
      description="Create your account to join the pharmacy."
      footer={
        <Link className="underline underline-offset-4" to={routes.login}>
          Already have an account? Sign in
        </Link>
      }
    >
      {!token ? (
        <Alert variant="destructive">
          <AlertDescription>
            This invitation link is missing its token. Ask the owner to resend it.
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
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {fieldErrors.name ? (
              <p className="text-xs text-destructive">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {fieldErrors.password ? (
              <p className="text-xs text-destructive">{fieldErrors.password}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password-confirmation">Confirm password</Label>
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

          <Button className="w-full" type="submit" disabled={accept.isPending}>
            {accept.isPending ? 'Joining…' : 'Join pharmacy'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
