"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestUserPasswordReset } from "@/lib/actions/passwordReset";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Input";
import styles from "../Auth.module.css";

const initialState: Awaited<ReturnType<typeof requestUserPasswordReset>> = { ok: true };

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(
    requestUserPasswordReset,
    initialState
  );

  const errors = (state?.ok === false ? state.fieldErrors : undefined) as
    | Partial<{ email: string }>
    | undefined;

  return (
    <div className={styles.wrap}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.title}>Forgot password</div>
          <div className={styles.sub}>We’ll email you a reset link</div>
        </div>

        <form className={styles.body} action={formAction}>
          {state?.ok === true && state?.requested ? (
            <div className={styles.success}>
              If the email exists, a reset link was sent.
            </div>
          ) : null}

          {state?.ok === false && state?.formError ? (
            <div className={styles.error}>{state.formError}</div>
          ) : null}

          <InputField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
            error={errors?.email}
          />

          <div className={styles.actions}>
            <Link className={styles.link} href="/auth/login">
              Back to sign in
            </Link>
            <Button variant="primary" disabled={pending} type="submit">
              {pending ? "Sending…" : "Send reset link"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
