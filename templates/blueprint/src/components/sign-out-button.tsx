import { LogOut } from 'lucide-react'

export function SignOutButton() {
  return (
    <form
      action="/api/auth/sign-out"
      className="blueprint-sign-out"
      method="POST"
    >
      <button
        aria-label="Sair"
        className="blueprint-sign-out__button"
        title="Sair"
        type="submit"
      >
        <LogOut
          aria-hidden
          size={14}
          strokeWidth={2}
        />
      </button>
    </form>
  )
}
