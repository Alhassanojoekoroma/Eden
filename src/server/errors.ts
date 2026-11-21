export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function missing(): never {
  throw new AppError("NOT_FOUND", 404, "This item is unavailable.");
}
