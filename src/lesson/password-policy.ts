export const passwordMin = 12;
export const passwordMax = 128;
export const strengthNames = ["Weak", "Fair", "Good", "Strong"] as const;

// Load the local dictionary only when creating a password. No password leaves the form for estimation.
export async function passwordStrength(password: string) {
  const { default: estimate } = await import("zxcvbn");
  const { score } = estimate(password.slice(0, passwordMax), [
    "eden",
    "sierra leone",
    "student",
  ]);
  return Math.max(0, score - 1);
}
