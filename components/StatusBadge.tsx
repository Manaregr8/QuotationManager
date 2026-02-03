import styles from "./StatusBadge.module.css";

export function StatusBadge({
  status,
}: {
  status: "PENDING" | "QUOTED" | "PAID";
}) {
  const cls =
    status === "PENDING"
      ? styles.pending
      : status === "QUOTED"
        ? styles.quoted
        : styles.paid;

  return (
    <span className={[styles.badge, cls].join(" ")}>
      <span className={styles.dot} />
      <span className={styles.text}>
        {status === "PENDING" ? "Pending" : status === "QUOTED" ? "Quoted" : "Paid"}
      </span>
    </span>
  );
}
