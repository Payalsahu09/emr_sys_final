import { NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { getSession } from "@/lib/session";

type LoginBody = {
  email?: string;
  password?: string;
};

export async function POST(request: Request) {
  let body: LoginBody;

  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim();
  const password = body.password;

  if (!email || !password) {
    return NextResponse.json({ message: "Email and password are required." }, { status: 400 });
  }

  const user = await authenticateUser({ email, password });

  if (!user) {
    return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
  }

  const session = await getSession();
  session.user = user;
  session.isLoggedIn = true;
  await session.save();

  return NextResponse.json({
    message: "Login successful.",
    user,
  });
}
