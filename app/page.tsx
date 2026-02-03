import Link from "next/link";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.brand}>
          Quotation<span className={styles.accent}>Pro</span>
        </div>
        <h1 className={styles.h1}>Quotation management system</h1>
        <p className={styles.p}>
          Create parts requests, receive quotations, and complete payments — with
          admin-controlled pricing and notifications.
        </p>

        <div className={styles.ctas}>
          <Link className={styles.primary} href="/auth/login">
            Client Login
          </Link>
          <Link className={styles.secondary} href="/auth/admin">
            Admin Login
          </Link>
        </div>
      </main>
    </div>
  );
}
