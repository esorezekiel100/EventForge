"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  emailSignInAction,
  googleSignInAction,
  signInAction,
  signUpAction,
} from "@/app/actions/auth-actions";
import type { AuthActionState } from "@/types/auth";

const initialState: AuthActionState = {};

export function SignInForm({
  providers,
  registered,
}: {
  providers: { email: boolean; google: boolean };
  registered: boolean;
}) {
  const [state, action, pending] = useActionState(signInAction, initialState);
  const [emailState, emailAction, emailPending] = useActionState(
    emailSignInAction,
    initialState,
  );

  return (
    <div className="space-y-5">
      {registered && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          Your account is ready. Sign in to continue.
        </p>
      )}
      <form action={action} className="space-y-4">
        <AuthField
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
        />
        <AuthField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
        />
        {state.error && (
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Signing in..." : "Sign in"}
        </button>
      </form>

      {providers.email && (
        <>
          <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <span className="h-px flex-1 bg-[var(--border)]" />
            OR CONTINUE WITH EMAIL LINK
            <span className="h-px flex-1 bg-[var(--border)]" />
          </div>
          <form action={emailAction} className="space-y-3">
            <AuthField
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
            />
            {(emailState.error || emailState.success) && (
              <p
                role={emailState.error ? "alert" : "status"}
                className={`text-sm ${emailState.error ? "text-red-600" : "text-emerald-700"}`}
              >
                {emailState.error ?? emailState.success}
              </p>
            )}
            <button
              disabled={emailPending}
              className="w-full rounded-xl border px-4 py-3 font-semibold transition hover:bg-[var(--background)] disabled:opacity-60"
            >
              {emailPending ? "Sending link..." : "Email me a sign-in link"}
            </button>
          </form>
        </>
      )}

      {providers.google && (
        <form action={googleSignInAction}>
          <button className="w-full rounded-xl border px-4 py-3 font-semibold transition hover:bg-[var(--background)]">
            Continue with Google
          </button>
        </form>
      )}
      <p className="text-center text-sm text-[var(--muted)]">
        New to EventForge?{" "}
        <Link
          className="font-semibold text-[var(--accent)] hover:underline"
          href="/sign-up"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, initialState);

  return (
    <form action={action} className="space-y-4">
      <AuthField
        label="Your name"
        name="name"
        type="text"
        autoComplete="name"
      />
      <AuthField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
      />
      <AuthField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
      />
      <p className="text-xs text-[var(--muted)]">Use at least 12 characters.</p>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-sm text-emerald-700">
          {state.success}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Creating account..." : "Create account"}
      </button>
      <p className="text-center text-sm text-[var(--muted)]">
        Already have an account?{" "}
        <Link
          className="font-semibold text-[var(--accent)] hover:underline"
          href="/sign-in"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

function AuthField(props: {
  label: string;
  name: string;
  type: string;
  autoComplete: string;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{props.label}</span>
      <input
        required
        name={props.name}
        type={props.type}
        autoComplete={props.autoComplete}
        className="w-full rounded-xl border bg-[var(--surface)] px-3.5 py-3 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
      />
    </label>
  );
}
