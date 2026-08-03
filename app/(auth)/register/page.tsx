import { register } from "../actions";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

export default function RegisterPage({ searchParams }: { searchParams: { error?: string } }) {
  const params = searchParams;
  return (
    <Card>
      <CardTitle>Create your account</CardTitle>
      {params.error && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
      <form action={register} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">
          Full name
          <Input className="mt-1" name="full_name" required />
        </label>
        <label className="block text-sm font-medium">
          Email
          <Input className="mt-1" name="email" type="email" required />
        </label>
        <label className="block text-sm font-medium">
          Password
          <Input className="mt-1" minLength={8} name="password" type="password" required />
        </label>
        <SubmitButton className="w-full" pendingText="Creating account...">
          Register
        </SubmitButton>
      </form>
      <p className="mt-5 text-sm text-slate-600">
        Already registered? <a href="/login">Sign in</a>
      </p>
    </Card>
  );
}
