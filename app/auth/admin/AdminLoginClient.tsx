"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Input";
import styles from "../Auth.module.css";

export default function AdminLoginClient() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      email,
      password,
      loginType: "admin",
      redirect: false,
    });

    setLoading(false);

    if (!res || res.error) {
      setError("Invalid admin credentials.");
      return;
    }

    window.location.href = next;
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.title}>Admin sign in</div>
          <div className={styles.sub}>Protected admin console</div>
        </div>

        <form className={styles.body} onSubmit={onSubmit}>
          {error ? <div className={styles.error}>{error}</div> : null}

          <div className={styles.row}>
            <InputField
              label="Admin Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@company.com"
              required
            />
            <InputField
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className={styles.actions}>
            <Link className={styles.link} href="/auth/login">
              Back to client login
            </Link>
            <Button variant="primary" disabled={loading} type="submit">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </div>

          <div className={styles.sub}>
            <Link className={styles.link} href="/auth/admin/forgot">
              Forgot password?
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
