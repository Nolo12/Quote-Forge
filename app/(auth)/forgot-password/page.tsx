import { resetPassword } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export default function ForgotPasswordPage({ searchParams }: { searchParams: { error?: string } }) {
  const params = searchParams;
  return (
    <Card>
      <CardTitle>Reset password</CardTitle>
      {params.error && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
      <form action={resetPassword} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">
          Email
          <Input className="mt-1" name="email" type="email" required />
        </label>
        <SubmitButton className="w-full" pendingText="Sending reset link...">
          Send reset link
        </SubmitButton>
      </form>
    </Card>
  );
}
