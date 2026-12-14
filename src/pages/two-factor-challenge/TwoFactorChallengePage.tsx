import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTwoFactorChallenge } from '@/entities/session/api/authMutations'
import { meQueryKey } from '@/entities/session/api/sessionQueries'
import { AuthShell } from '@/features/auth/ui/AuthShell'
import { safeRedirect } from '@/features/auth/lib/redirect'
import { apiErrorMessage } from '@/shared/api/errors'
import { routes } from '@/shared/config/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function TwoFactorChallengePage() {
  const [mode, setMode] = useState<'code' | 'recovery'>('code')
  const [code, setCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const challenge = useTwoFactorChallenge()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const redirect = safeRedirect(searchParams.get('redirect'))

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    try {
      await challenge.mutateAsync(
        mode === 'code' ? { code } : { recovery_code: recoveryCode },
      )
      await queryClient.invalidateQueries({ queryKey: meQueryKey })
      navigate(redirect, { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught))
    }
  }

  return (
    <AuthShell
      title="Two-factor authentication"
      description="Enter the code from your authenticator app."
      footer={
        <Link className="underline underline-offset-4" to={routes.login}>
          Back to sign in
        </Link>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {mode === 'code' ? (
          <div className="space-y-2">
            <Label htmlFor="code">Authentication code</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              maxLength={10}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="recovery-code">Recovery code</Label>
            <Input
              id="recovery-code"
              autoComplete="one-time-code"
              autoFocus
              required
              value={recoveryCode}
              onChange={(event) => setRecoveryCode(event.target.value)}
            />
          </div>
        )}

        <Button className="w-full" type="submit" disabled={challenge.isPending}>
          {challenge.isPending ? 'Verifying…' : 'Verify'}
        </Button>

        <Button
          className="w-full"
          type="button"
          variant="ghost"
          onClick={() => {
            setMode(mode === 'code' ? 'recovery' : 'code')
            setError(null)
          }}
        >
          {mode === 'code' ? 'Use a recovery code' : 'Use an authenticator code'}
        </Button>
      </form>
    </AuthShell>
  )
}
