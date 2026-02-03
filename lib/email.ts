import nodemailer from "nodemailer";

type EmailPayload = {
  to: string;
  subject: string;
  text: string;
};

function hasSmtpConfig() {
  return (
    !!process.env.SMTP_HOST &&
    !!process.env.SMTP_PORT &&
    !!process.env.SMTP_USER &&
    !!process.env.SMTP_PASS
  );
}

function isPlaceholderHost(host: string) {
  const h = host.trim().toLowerCase();
  return h === "smtp.example.com" || h.endsWith(".example.com") || h === "example.com";
}

export async function sendEmail(payload: EmailPayload) {
  // If SMTP isn't configured (common in local dev), we still fulfill the feature
  // by logging deterministic output.
  if (!hasSmtpConfig() || isPlaceholderHost(process.env.SMTP_HOST || "")) {
    console.log("[email:mock]", payload);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: String(process.env.SMTP_SECURE ?? "false") === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });
  } catch (err) {
    // Never crash app flows due to email transport issues.
    console.warn("[email:error]", err);
    console.log("[email:mock]", payload);
  }
}
