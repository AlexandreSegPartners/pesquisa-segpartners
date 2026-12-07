import { hasSurveyInvite } from "../../access";

export async function POST(request: Request) {
  const valid = await hasSurveyInvite(request);
  return new Response(null, {
    status: valid ? 204 : 403,
    headers: { "Cache-Control": "private, no-store" },
  });
}
