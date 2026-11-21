import { cookies } from "next/headers";
import { body, endpoint } from "@/server/http";
import {
  accessInput,
  consumeLink,
  login,
  register,
  requestLink,
} from "@/server/access";
export const POST = endpoint(async (req) => {
  const input = await body(req, accessInput);
  switch (input.operation) {
    case "register":
      return register(input.email, input.password);
    case "forgot":
      return requestLink(input.email, "reset");
    case "resend":
      return requestLink(input.email, "verify");
    case "verify":
      return consumeLink(input.token, "verify");
    case "reset":
      return consumeLink(input.token, "reset", input.password);
    case "login": {
      const { token, expires } = await login(input.email, input.password);
      const secure =
        new URL(process.env.AUTH_URL || req.url).protocol === "https:";
      (await cookies()).set(
        (secure ? "__Secure-" : "") + "authjs.session-token",
        token,
        { httpOnly: true, sameSite: "lax", secure, path: "/", expires },
      );
      return { signedIn: true };
    }
  }
});
