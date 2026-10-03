import type { Prisma } from "@/generated/prisma/client";
export function parseContent(raw: FormDataEntryValue | null): Prisma.InputJsonObject | undefined;
export function readingTime(content: unknown): number | null;
