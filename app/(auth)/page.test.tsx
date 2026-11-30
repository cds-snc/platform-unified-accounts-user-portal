import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAllSessions } from "@lib/cookies";

import Page from "./page";

vi.mock("@lib/cookies", () => ({
  getAllSessions: vi.fn(),
}));

vi.mock("@components/auth/AuthPanel", () => ({
  AuthPanel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("./components/SignIn", () => ({
  SignIn: () => null,
}));

describe("login page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not pass session tokens to the client SignIn component", async () => {
    vi.mocked(getAllSessions).mockResolvedValue([
      {
        id: "session-1",
        token: "secret-session-token",
        loginName: "person@canada.ca",
        displayName: "Person",
        userId: "user-1",
        requestId: "oidc_request",
        creationTs: "1",
        expirationTs: "2",
        changeTs: "3",
      },
    ]);

    const view = await Page({ searchParams: Promise.resolve({}) });
    const signIn = view.props.children;

    expect(signIn.props.allSessions).toEqual(
      new Map([["session-1", { id: "session-1", loginName: "person@canada.ca" }]])
    );
  });
});
