import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import {
  useConfirmTwoFactor,
  useDisableTwoFactor,
  useEnableTwoFactor,
} from '@/shared/domain/session/api/authMutations'
import { useRecoveryCodes } from '@/shared/domain/session/api/useRecoveryCodes'
import { homePathFor, requiresTwoFactor } from '@/shared/domain/session/model/types'
import { AuthShell } from '@/areas/portal/components/AuthShell'
import { apiErrorMessage } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function TwoFactorSetupPage() {
  const me = useMe()
  const [searchParams] = useSearchParams()
  const required = searchParams.get('required') === '1'
  const [code, setCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const enable = useEnableTwoFactor()
  const confirm = useConfirmTwoFactor()
  const disable = useDisableTwoFactor()
  const recoveryCodes = useRecoveryCodes(Boolean(me.data?.two_factor_enabled))

  const isEnabled = Boolean(me.data?.two_factor_enabled)
  const mustKeepTwoFactor = me.data ? requiresTwoFactor(me.data) : false
  const setup = enable.data

  async function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    try {
      await confirm.mutateAsync(code)
      setCode('')
    } catch (caught) {
      setError(apiErrorMessage(caught))
    }
  }

  return (
    <AuthShell
      title={isEnabled ? 'Two-factor authentication' : 'Set up two-factor authentication'}
      description={
        required
          ? 'Organization owners and platform admins must enable 2FA before using the portal.'
          : 'Protect your account with an authenticator app.'
      }
      footer={
        me.data ? (
          <Link className="underline underline-offset-4" to={homePathFor(me.data)}>
            Continue to PharmaSpot
          </Link>
        ) : null
      }
    >
      {required && !isEnabled ? (
        <Alert className="mb-4" variant="destructive">
          <AlertDescription>2FA is required for this account.</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert className="mb-4" variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {isEnabled ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Authenticator-based 2FA is active. Keep your recovery codes somewhere safe.
          </p>

          {recoveryCodes.data ? (
            <div className="rounded-md border bg-muted/40 p-3">
              <p className="mb-2 text-xs font-medium uppercase">Recovery codes</p>
              <div className="grid grid-cols-2 gap-1 font-mono text-xs">
                {recoveryCodes.data.map((recoveryCode) => (
                  <span key={recoveryCode}>{recoveryCode}</span>
                ))}
              </div>
            </div>
          ) : null}

          {mustKeepTwoFactor ? (
            <Alert>
              <AlertDescription>
                Owners and platform admins must keep 2FA enabled to access the portal.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="disable-password">Password</Label>
                <Input
                  id="disable-password"
                  type="password"
                  autoComplete="current-password"
                  value={disablePassword}
                  onChange={(event) => setDisablePassword(event.target.value)}
                />
              </div>

              <Button
                variant="destructive"
                type="button"
                disabled={disable.isPending || disablePassword === ''}
                onClick={() => {
                  if (window.confirm('Disable two-factor authentication for this account?')) {
                    setError(null)
                    disable.mutate(disablePassword, {
                      onError: (caught) => setError(apiErrorMessage(caught)),
                      onSuccess: () => setDisablePassword(''),
                    })
                  }
                }}
              >
                {disable.isPending ? 'Disabling…' : 'Disable 2FA'}
              </Button>
            </>
          )}
        </div>
      ) : setup ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Scan this QR code with your authenticator app, then enter the six-digit code.
          </p>

          <div
            className="mx-auto w-fit rounded-md bg-white p-3"
            dangerouslySetInnerHTML={{ __html: setup.qr_code_svg }}
          />

          <div className="space-y-1">
            <p className="text-xs font-medium uppercase">Manual setup key</p>
            <code className="block overflow-x-auto rounded bg-muted p-2 text-xs">
              {setup.secret}
            </code>
          </div>

          <form className="space-y-3" onSubmit={onConfirm}>
            <div className="space-y-2">
              <Label htmlFor="code">Authenticator code</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={10}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
            <Button className="w-full" type="submit" disabled={confirm.isPending}>
              {confirm.isPending ? 'Confirming…' : 'Confirm and enable'}
            </Button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            You will need an authenticator app such as Google Authenticator, 1Password, or Authy.
          </p>
          <Button
            className="w-full"
            type="button"
            disabled={enable.isPending}
            onClick={() => {
              setError(null)
              enable.mutate(undefined, {
                onError: (caught) => setError(apiErrorMessage(caught)),
              })
            }}
          >
            {enable.isPending ? 'Preparing…' : 'Start 2FA setup'}
          </Button>
        </div>
      )}
    </AuthShell>
  )
}
