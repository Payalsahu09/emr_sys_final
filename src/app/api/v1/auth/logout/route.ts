import { NextResponse } from "next/server";
import { getIronSession } from "iron-session";
import { sessionOptions, type AuthSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const response = NextResponse.json({ message: "Logged out successfully" });

  const session = await getIronSession<AuthSession>(request, response, sessionOptions);
  session.user = undefined;
  session.isLoggedIn = false;
  await session.save();

  return response;
}

export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/signin", request.url), 303);

  const session = await getIronSession<AuthSession>(request, response, sessionOptions);
  session.user = undefined;
  session.isLoggedIn = false;
  await session.save();

  return response;
}

export async function DELETE(request: Request) {
  const response = NextResponse.json({ message: "Logged out successfully" });

  const session = await getIronSession<AuthSession>(request, response, sessionOptions);
  session.user = undefined;
  session.isLoggedIn = false;
  await session.save();

  return response;
}
