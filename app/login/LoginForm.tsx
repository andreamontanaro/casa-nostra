'use client'

import { useActionState } from 'react'
import { login, type LoginState } from '@/app/actions/auth'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const initialState: LoginState = {}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initialState)

  return (
    <form action={action} className="flex flex-col gap-4">
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        defaultValue={state.email}
        required
        disabled={pending}
      />
      <PasswordInput
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        disabled={pending}
      />

      {state.error && (
        <p role="alert" className="rounded-field bg-warning-muted px-3.5 py-2.5 text-sm font-semibold text-warning-soft">
          {state.error}
        </p>
      )}

      <Button type="submit" loading={pending} size="lg" className="mt-1 w-full">
        Entra
      </Button>
    </form>
  )
}
