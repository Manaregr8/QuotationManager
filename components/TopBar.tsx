"use client";

import { signOut } from "next-auth/react";
import { Button } from "./ui/Button";
import styles from "./Shell.module.css";

export function TopBar({
  title,
  subtitle,
  unreadCount,
}: {
  title: string;
  subtitle: string;
  unreadCount: number;
}) {
  return (
    <div className={styles.topbar}>
      <div className={styles.topLeft}>
        <div className={styles.title}>{title}</div>
        <div className={styles.sub}>{subtitle}</div>
      </div>

      <div className={styles.topActions}>
        <div className={styles.bell} aria-label="Unread notifications">
          <span>Notifications</span>
          <span className={styles.bellCount}>{unreadCount}</span>
        </div>
        <Button
          variant="default"
          onClick={() => signOut({ callbackUrl: "/" })}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}
