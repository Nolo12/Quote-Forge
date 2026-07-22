import { signIn, signInWithGoogle } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage({ searchParams }: { searchParams: { error?: string; message?: string; next?: string } }) {
  const params = searchParams;
  const next = params.next?.startsWith("/") && !params.next.startsWith("//") ? params.next : "/app/dashboard";
  return (
    <Card>
      <CardTitle>Sign in</CardTitle>
      {params.error && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
      {params.message && <p className="mt-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{params.message}</p>}
      <form action={signIn} className="mt-5 space-y-4">
        <input name="next" type="hidden" value={next} />
        <label className="block text-sm font-medium">
          Email
          <Input className="mt-1" name="email" type="email" required />
        </label>
        <label className="block text-sm font-medium">
          Password
          <Input className="mt-1" name="password" type="password" required />
        </label>
        <Button className="w-full" type="submit">
          Sign in
        </Button>
      </form>
      <form action={signInWithGoogle} className="mt-3">
        <input name="next" type="hidden" value={next} />
        <Button className="w-full" type="submit" variant="secondary">
          Continue with Google
        </Button>
      </form>
      <div className="mt-5 flex justify-between text-sm text-slate-600">
        <a href="/forgot-password">Forgot password?</a>
        <a href="/register">Create account</a>
      </div>
    </Card>
  );
}
