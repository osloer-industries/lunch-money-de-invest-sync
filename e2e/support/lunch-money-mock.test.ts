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
    mock = new LunchMoneyMockServer(0);
    await mock.start();
    const postTags = (body: string) =>
      fetch(`${mock?.baseUrl ?? ""}/tags`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${lunchMoneyE2eApiKey}`,
          "Content-Type": "application/json",
        },
        body,
      });

    const badJson = await postTags("{not-json");
    const badJsonText = await badJson.text();
    expect(badJson.status).toBe(400);
    expect(badJsonText).toBe(JSON.stringify({ message: "Bad Request" }));
    expect(badJsonText.toLowerCase()).not.toContain("stack");
    expect(badJsonText).not.toContain("SyntaxError");

    const serverError = await postTags("null");
    const serverErrorText = await serverError.text();
    expect(serverError.status).toBe(500);
    expect(serverErrorText).toBe(JSON.stringify({ message: lunchMoneyMockGenericErrorMessage }));
    expect(serverErrorText.toLowerCase()).not.toContain("stack");
    expect(serverErrorText).not.toContain("TypeError");
  });
});