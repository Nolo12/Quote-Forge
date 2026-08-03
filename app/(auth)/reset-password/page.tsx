import { updatePassword } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export default function ResetPasswordPage({ searchParams }: { searchParams: { error?: string } }) {
  const params = searchParams;
  return (
    <Card>
      <CardTitle>Choose a new password</CardTitle>
      {params.error && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
      <form action={updatePassword} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">
          New password
          <Input className="mt-1" minLength={8} name="password" type="password" required />
        </label>
        <SubmitButton className="w-full" pendingText="Updating password...">
          Update password
        </SubmitButton>
      </form>
    </Card>
  );
}
