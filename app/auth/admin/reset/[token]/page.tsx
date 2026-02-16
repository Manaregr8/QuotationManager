import AdminResetClient from "./ResetClient";

export default async function AdminResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <AdminResetClient token={token} />;
}
