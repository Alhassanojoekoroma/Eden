import { signIn, signOut } from "@/auth";
import { ClearStudyButton } from "./clear-study-button";
import { GoogleMark } from "./brand";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { learningDestination, withDestination } from "@/navigation";
import { matchesAuthOrigin, requestOrigin } from "@/server/origin";

export function GoogleButton({ next }: { next: string }) {
  return (
    <form
      action={async () => {
        "use server";
        if (!matchesAuthOrigin(requestOrigin(await headers())))
          redirect(
            withDestination("/signin", next) +
              (next === "/home" ? "?" : "&") +
              "error=OriginMismatch",
          );
        await signIn("google", { redirectTo: learningDestination(next) });
      }}
    >
      <button className="button google">
        <span className="google-icon">
          <GoogleMark />
        </span>
        Continue with Google
      </button>
    </form>
  );
}
export function SignOut() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirect: false, redirectTo: "/" });
        redirect("/");
      }}
    >
      <ClearStudyButton />
    </form>
  );
}
