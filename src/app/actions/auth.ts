"use server";

import { redirect } from "next/navigation";
import { verifyCredentials, createSession, deleteSession } from "@/lib/auth";
import { headers } from "next/headers";
import { parseLoginInput, trustedLoginIp } from "@/lib/login-rate-limit";
import { checkLoginRateLimit } from "@/lib/login-rate-limit-store";

export async function login(
  _prev: { error?: string } | undefined,
  formData: FormData,
) {
  const input = parseLoginInput(formData);
  if (!input) {
    return { error: "Invalid credentials" };
  }
  try {
    if (!(await checkLoginRateLimit(trustedLoginIp(await headers()), input.email))) {
      return { error: "Too many attempts. Please try again later." };
    }
  } catch (error) {
    console.error("Login rate limiter unavailable", error);
    return { error: "Login is temporarily unavailable. Please try again later." };
  }
  const valid = await verifyCredentials(input.email, input.password);
  if (!valid) {
    return { error: "Invalid credentials" };
  }

  await createSession();
  redirect("/admin");
}

export async function logout() {
  await deleteSession();
  redirect("/admin/login");
}
