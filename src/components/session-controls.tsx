import { signIn, signOut } from "@/auth";
import { GoogleMark } from "./brand";
export function GoogleButton() {
  return (
    <form
      action={async () => {
        "use server";
        await signIn("google", { redirectTo: "/home" });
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
        await signOut({ redirectTo: "/" });
      }}
    >
      <button className="text-button">Sign out</button>
    </form>
  );
}
