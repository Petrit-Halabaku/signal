import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "../../server/auth/session";
import { AuthLayout } from "../_components/auth-layout";
import { Unavailable } from "../_components/feedback";
import { SignInForm } from "./form";
import { returnPath } from "./return-path";

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const next = returnPath((await searchParams).next);
  const session = await getOperator();
  if (session.status === "ready") redirect(next);

  return (
    <AuthLayout
      variant="sign-in"
      title="Sign in"
      description="Use your local operator account to open the synthetic workspace."
      footer={
        <>
          New to SIGNAL?{" "}
          <Link
            className="signal-link text-foreground"
            href={`/sign-up?${new URLSearchParams({ next })}`}
          >
            Create an account
          </Link>
        </>
      }
    >
      {session.status === "unavailable" ? (
        <Unavailable />
      ) : (
        <SignInForm next={next} />
      )}
    </AuthLayout>
  );
}
