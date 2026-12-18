import { expect, test } from "@playwright/test";

test("Study Board writes a separate worked example and returns to the same exercise", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: false })));
  await page.goto("/sample");
  await page.getByRole("button", { name: "Study Board", exact: true }).click();
  const board = page.getByRole("dialog", { name: "Study Board" });
  await expect(board).toBeVisible();
  await expect(board.getByText("Find the missing angle.", { exact: true })).toBeVisible();
  await expect(board.getByRole("listitem")).toHaveCount(1);
  await board.getByRole("button", { name: "Next step" }).click();
  await expect(board.getByRole("listitem")).toHaveCount(2);
  await expect(board.getByText(/85.*120.*65.*270/)).toBeVisible();
  await board.getByRole("button", { name: "Next step" }).click();
  await expect(board.getByText(/360.*270.*90/)).toBeVisible();
  await expect(board).not.toContainText(/\b50(?:\u00b0|\s+degrees)/);
  await expect(board.getByRole("listitem")).toHaveCount(3);
  await board.getByRole("button", { name: "Next step" }).click();
  await board.getByRole("button", { name: "Back to the question" }).click();
  await expect(board).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Find the missing angle." })).toBeVisible();
});

test("Buddy offers the Study Board after a learner asks for more help", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: false })));
  await page.goto("/sample");
  await page.getByTestId("tutor-ask-input").click();
  const input = page.getByTestId("tutor-ask-input");
  await input.fill("I don't know the answer to the question.");
  await input.press("Enter");
  await expect(page.getByTestId("tutor-bubble")).toContainText(/marked sectors/i);
  await input.fill("Can you enlighten me more?");
  await input.press("Enter");
  await expect(page.getByTestId("tutor-bubble")).toContainText(/open the Study Board/i);
  await input.fill("Yes, please");
  await input.press("Enter");
  await expect(page.getByRole("dialog", { name: "Study Board" })).toBeVisible();
});
