"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetAdminPassword } from "@/lib/actions/passwordReset";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Input";
import styles from "../../../Auth.module.css";

type Props = { token: string };

const initialState: Awaited<ReturnType<typeof resetAdminPassword>> = { ok: true };

export default function AdminResetClient({ token }: Props) {
  const [state, formAction, pending] = useActionState(resetAdminPassword, initialState);

  const errors = (state?.ok === false ? state.fieldErrors : undefined) as
    | Partial<{ password: string; confirmPassword: string; token: string }>
    | undefined;

  return (
    <div className={styles.wrap}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.title}>Admin reset password</div>
          <div className={styles.sub}>Choose a new password</div>
        </div>

        <form className={styles.body} action={formAction}>
          <input type="hidden" name="token" value={token} />

          {state?.ok === true && state?.reset ? (
            <div className={styles.success}>
              Password updated. You can now sign in.
            </div>
          ) : null}

          {state?.ok === false && state?.formError ? (
            <div className={styles.error}>{state.formError}</div>
          ) : null}

          <div className={styles.row}>
            <InputField
              label="New Password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 characters"
              required
              error={errors?.password}
            />
            <InputField
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat password"
              required
              error={errors?.confirmPassword}
            />
          </div>

          <div className={styles.actions}>
            <Link className={styles.link} href="/auth/admin">
              Back to admin sign in
            </Link>
            <Button variant="primary" disabled={pending} type="submit">
              {pending ? "Updating…" : "Update password"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
