"use server";

import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const PAGE_SIZE = 24;
const assetSelect = { id: true, title: true, altText: true, url: true } as const;

type MediaAsset = { id: string; title: string; altText: string; url: string };
type MediaInput = { id?: string; title: string; altText: string; url: string };
type MediaInputResult = { value: MediaInput } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseMediaInput(input: unknown, requireId = false): MediaInputResult {
  if (!isRecord(input)) return { error: "Enter an image URL, title, and alternative text." };
  const { id, title: rawTitle, altText: rawAlt, url: rawUrl } = input;
  if (requireId && (typeof id !== "string" || id.length > 64)) return { error: "Invalid image." };
  if (typeof rawTitle !== "string" || typeof rawAlt !== "string" || typeof rawUrl !== "string") {
    return { error: "Enter an image URL, title, and alternative text." };
  }
  const title = rawTitle.trim();
  const altText = rawAlt.trim();
  const inputUrl = rawUrl.trim();
  if (!title || title.length > 120) return { error: "Give this image a title under 120 characters." };
  if (!altText || altText.length > 500) return { error: "Describe the image in alternative text (up to 500 characters)." };
  if (inputUrl.length > 2048) return { error: "Image URLs must be under 2048 characters." };
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(inputUrl);
  } catch {
    return { error: "Enter a valid image URL." };
  }
  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password) {
    return { error: "Images need a valid HTTPS URL without embedded credentials." };
  }
  return { value: { ...(requireId && typeof id === "string" ? { id } : {}), title, altText, url: parsedUrl.toString() } };
}

export async function listMediaAssets(input: unknown = {}): Promise<
  { assets: MediaAsset[]; page: number; totalPages: number; total: number } | { error: string }
> {
  await requireAuth();
  const query = isRecord(input) && typeof input.query === "string"
    ? input.query.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 100)
    : "";
  const requestedPage = isRecord(input) && typeof input.page === "number" && Number.isFinite(input.page)
    ? Math.max(1, Math.floor(input.page))
    : 1;
  const where = query ? {
    OR: [
      { title: { contains: query, mode: "insensitive" as const } },
      { altText: { contains: query, mode: "insensitive" as const } },
      { url: { contains: query, mode: "insensitive" as const } },
    ],
  } : {};
  try {
    const total = await prisma.mediaAsset.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(requestedPage, totalPages);
    const assets = await prisma.mediaAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: assetSelect,
    });
    return { assets, page, totalPages, total };
  } catch (error) {
    console.error("Media library query failed", error);
    return { error: "Could not load the media library." };
  }
}

export async function createMediaAsset(input: unknown): Promise<{ asset: MediaAsset } | { error: string }> {
  await requireAuth();
  const parsed = parseMediaInput(input);
  if ("error" in parsed) return parsed;
  try {
    const asset = await prisma.mediaAsset.create({ data: parsed.value, select: assetSelect });
    return { asset };
  } catch (error) {
    console.error("Media library save failed", error);
    return { error: "Could not save the image. Please try again." };
  }
}

export async function updateMediaAsset(input: unknown): Promise<{ asset: MediaAsset } | { error: string }> {
  await requireAuth();
  const parsed = parseMediaInput(input, true);
  if ("error" in parsed) return parsed;
  const id = parsed.value.id;
  if (!id) return { error: "Invalid image." };
  try {
    const asset = await prisma.mediaAsset.update({
      where: { id },
      data: { title: parsed.value.title, altText: parsed.value.altText, url: parsed.value.url },
      select: assetSelect,
    });
    return { asset };
  } catch (error) {
    console.error("Media library update failed", error);
    return { error: "Could not update the image. Please try again." };
  }
}

export async function deleteMediaAsset(id: unknown): Promise<{ success: true } | { error: string }> {
  await requireAuth();
  if (typeof id !== "string" || id.length > 64) return { error: "Invalid image." };
  try {
    await prisma.mediaAsset.delete({ where: { id } });
    return { success: true };
  } catch (error) {
    console.error("Media library delete failed", error);
    return { error: "Could not remove this image." };
  }
}
