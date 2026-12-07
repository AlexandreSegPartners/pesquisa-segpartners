import { env } from "cloudflare:workers";

async function matchesSecret(value: string, expected: string | undefined) {
  if (!expected || !/^[a-f0-9]{64}$/.test(expected)) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected.charCodeAt(index) ^ actual.charCodeAt(index);
  }
  return difference === 0;
}

export async function hasPanelAccess(request: Request) {
  const password = request.headers.get("X-Panel-Password");
  return !!password && /^[A-Za-z0-9_-]{22}$/.test(password) &&
    await matchesSecret(password, env.PANEL_PASSWORD_SHA256);
}

export async function hasSurveyInvite(request: Request) {
  const token = request.headers.get("X-Survey-Invite");
  return !!token && /^[a-f0-9]{48}$/.test(token) &&
    await matchesSecret(token, env.SURVEY_INVITE_SHA256);
}
