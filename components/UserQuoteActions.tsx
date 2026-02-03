"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { acceptQuotation, type SimpleActionState } from "@/lib/actions/quotation";
import { mockPay, type PayState } from "@/lib/actions/payments";
import styles from "./UserQuoteActions.module.css";

declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpayScript() {
  return new Promise<boolean>((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    if (document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')) {
      // Script tag exists but Razorpay may not yet be ready.
      const interval = window.setInterval(() => {
        if (window.Razorpay) {
          window.clearInterval(interval);
          resolve(true);
        }
      }, 50);
      window.setTimeout(() => {
        window.clearInterval(interval);
        resolve(!!window.Razorpay);
      }, 4000);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function UserQuoteActions({
  requestId,
  accepted,
  paid,
}: {
  requestId: string;
  accepted: boolean;
  paid: boolean;
}) {
  const router = useRouter();
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [razorpayPaying, setRazorpayPaying] = useState(false);

  const [acceptState, acceptAction, accepting] = useActionState<
    SimpleActionState,
    FormData
  >(acceptQuotation, { ok: true });

  const [payState, payAction, paying] = useActionState<PayState, FormData>(
    mockPay,
    { ok: true }
  );

  const paymentGateway = useMemo(() => {
    const explicit = process.env.NEXT_PUBLIC_PAYMENT_GATEWAY;
    if (explicit === "MOCK" || explicit === "RAZORPAY") return explicit;
    return "RAZORPAY";
  }, []);

  async function payWithRazorpay() {
    setGatewayError(null);
    setRazorpayPaying(true);

    try {
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });

      const orderJson = (await orderRes.json().catch(() => null)) as any;
      if (!orderRes.ok || !orderJson?.ok) {
        const extra = orderJson?.details ? ` (${typeof orderJson.details === "string" ? orderJson.details : JSON.stringify(orderJson.details)})` : "";
        setGatewayError((orderJson?.error || "Failed to start payment.") + extra);
        setRazorpayPaying(false);
        return;
      }

      const ok = await loadRazorpayScript();
      if (!ok) {
        setGatewayError("Failed to load Razorpay Checkout.");
        setRazorpayPaying(false);
        return;
      }

      const options = {
        key: orderJson.keyId,
        amount: orderJson.amount,
        currency: orderJson.currency,
        order_id: orderJson.orderId,
        name: "QuotationPro",
        description: `Payment for Request ${requestId.slice(0, 8)}`,
        handler: async (response: any) => {
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                requestId,
                razorpay_order_id: response?.razorpay_order_id,
                razorpay_payment_id: response?.razorpay_payment_id,
                razorpay_signature: response?.razorpay_signature,
              }),
            });
            const verifyJson = (await verifyRes.json().catch(() => null)) as any;
            if (!verifyRes.ok || !verifyJson?.ok) {
              setGatewayError(verifyJson?.error || "Payment verification failed.");
              setRazorpayPaying(false);
              return;
            }

            setRazorpayPaying(false);
            router.refresh();
          } catch {
            setGatewayError("Payment verification failed.");
            setRazorpayPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setRazorpayPaying(false);
          },
        },
        theme: {
          color: "#1f2937",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch {
      setGatewayError("Failed to start payment.");
      setRazorpayPaying(false);
    }
  }

  return (
    <div className={styles.wrap}>
      {acceptState.ok === false ? (
        <div className={styles.notice}>{acceptState.formError}</div>
      ) : null}
      {payState.ok === false ? (
        <div className={styles.notice}>{payState.formError}</div>
      ) : null}
      {gatewayError ? <div className={styles.notice}>{gatewayError}</div> : null}

      <div className={styles.row}>
        <form action={acceptAction}>
          <input type="hidden" name="requestId" value={requestId} readOnly />
          <Button variant="primary" type="submit" disabled={accepted || paid || accepting}>
            {accepted ? "Quotation accepted" : accepting ? "Accepting…" : "Accept quotation"}
          </Button>
        </form>

        {paymentGateway === "RAZORPAY" ? (
          <Button
            variant="default"
            type="button"
            onClick={payWithRazorpay}
            disabled={!accepted || paid || razorpayPaying}
          >
            {paid ? "Paid" : razorpayPaying ? "Opening payment…" : "Pay with Razorpay"}
          </Button>
        ) : (
          <form action={payAction}>
            <input type="hidden" name="requestId" value={requestId} readOnly />
            <Button variant="default" type="submit" disabled={!accepted || paid || paying}>
              {paid ? "Paid" : paying ? "Processing…" : "Pay (Mock Gateway)"}
            </Button>
          </form>
        )}
      </div>

      {paymentGateway === "MOCK" ? (
        <div className={styles.notice + " " + styles.success}>
          Payment gateway is mocked for local/dev. It will generate a payment reference
          and mark the request as Paid on success.
        </div>
      ) : (
        <div className={styles.notice + " " + styles.success}>
          You will be redirected to Razorpay Checkout to complete the payment.
        </div>
      )}
    </div>
  );
}
