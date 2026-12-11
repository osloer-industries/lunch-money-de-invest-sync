import { afterEach, describe, expect, it } from "vitest";
import {
  LunchMoneyMockServer,
  lunchMoneyE2eApiKey,
  lunchMoneyMockGenericErrorMessage,
} from "./lunch-money-mock.js";

describe("LunchMoneyMockServer", () => {
  let mock: LunchMoneyMockServer | undefined;

  afterEach(async () => {
    await mock?.stop();
    mock = undefined;
  });

  it("returns generic error bodies without stack traces", async () => {
    const port = 48_000 + Math.floor(Math.random() * 1000);
    mock = new LunchMoneyMockServer(port);
    await mock.start();
    const response = await fetch(`http://127.0.0.1:${port}/v2/tags`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lunchMoneyE2eApiKey}`,
        "Content-Type": "application/json",
      },
      body: "{not-json",
    });
    const text = await response.text();
    expect(response.status).toBe(400);
    expect(text).toBe(JSON.stringify({ message: "Bad Request" }));
    expect(text.toLowerCase()).not.toContain("stack");
    expect(text).not.toContain("SyntaxError");
    expect(lunchMoneyMockGenericErrorMessage).toBe("Internal Server Error");
  });
});