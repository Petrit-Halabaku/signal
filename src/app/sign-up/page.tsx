import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "../../server/auth/session";
import { AuthLayout } from "../_components/auth-layout";
import { Unavailable } from "../_components/feedback";
import { returnPath } from "../sign-in/return-path";
import { SignUpForm } from "./form";

export const metadata: Metadata = {
  title: "Create account | SIGNAL",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({
  searchParams,
}: PageProps<"/sign-up">) {
  const next = returnPath((await searchParams).next);
  const session = await getOperator();
  if (session.status === "ready") redirect(next);

  return (
    <AuthLayout
      variant="sign-up"
      title="Create an account"
      description="Register as an operator for this local synthetic workspace. You only see the searches and drafts you create."
      footer={
        <>
          Already registered?{" "}
          <Link
            className="signal-link text-foreground"
            href={`/sign-in?${new URLSearchParams({ next })}`}
          >
            Sign in
          </Link>
        </>
      }
    >
      {session.status === "unavailable" ? (
        <Unavailable />
      ) : (
        <SignUpForm next={next} />
      )}
    </AuthLayout>
  );
}
