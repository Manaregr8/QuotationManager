"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerUser } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Input";
import styles from "../Auth.module.css";

const initialState: Awaited<ReturnType<typeof registerUser>> = { ok: true };

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(registerUser, initialState);

  const errors = (state?.ok === false ? state.fieldErrors : {}) ?? {};

  return (
    <div className={styles.wrap}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.title}>Create account</div>
          <div className={styles.sub}>Email + password authentication</div>
        </div>

        <form className={styles.body} action={formAction}>
          {state?.ok === true && state?.registered ? (
            <div className={styles.success}>
              Account created. You can now sign in.
            </div>
          ) : null}

          {state?.ok === false && state?.formError ? (
            <div className={styles.error}>{state.formError}</div>
          ) : null}

          <div className={styles.row}>
            <InputField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
              error={errors.email}
            />
            <InputField
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 characters"
              required
              error={errors.password}
            />
          </div>

          <div className={styles.row}>
            <InputField
              label="Company Name"
              name="companyName"
              placeholder="Your company"
              required
              error={errors.companyName}
            />
            <InputField
              label="Mobile Number"
              name="mobileNumber"
              placeholder="Mobile"
              required
              error={errors.mobileNumber}
            />
          </div>

          <InputField
            label="GST Number"
            name="gstNumber"
            placeholder='Enter GST or type "NA" if company dont have gst'
            required
            error={errors.gstNumber}
          />

          <div className={styles.actions}>
            <Link className={styles.link} href="/auth/login">
              Back to sign in
            </Link>
            <Button variant="primary" disabled={pending} type="submit">
              {pending ? "Creating…" : "Create account"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
