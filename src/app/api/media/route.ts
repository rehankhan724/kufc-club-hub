import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getDb, makeId } from "@/lib/db";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg", ".bmp", ".heic", ".heif"]);
const VIDEO_EXTS = new Set([".mp4", ".mov", ".webm", ".m4v", ".avi", ".mkv", ".3gp", ".ogv"]);

function detectMediaType(filename: string, mime: string): "IMAGE" | "VIDEO" | "OTHER" {
  const ext = path.extname(filename).toLowerCase();
  if (mime.startsWith("image/") || IMAGE_EXTS.has(ext)) return "IMAGE";
  if (mime.startsWith("video/") || VIDEO_EXTS.has(ext)) return "VIDEO";
  return "OTHER";
}

export async function GET() {
  const db = await getDb();
  const items = await db.prepare("SELECT * FROM media_items ORDER BY created_at DESC").all();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const title = String(formData.get("title") || file.name);
    const caption = String(formData.get("caption") || "");
    const album = String(formData.get("album") || "MATCHDAY");
    const uploadedBy = String(formData.get("uploaded_by") || "Club Media Desk");
    const tournamentIdRaw = formData.get("tournament_id");
    const tournamentId = tournamentIdRaw ? String(tournamentIdRaw) : null;

    const bytes = Buffer.from(await file.arrayBuffer());
    let fileUrl = "";

    if (process.env.VERCEL) {
      if (bytes.length > 2.5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Max 2.5 MB file size on cloud free tier" },
          { status: 400 }
        );
      }
      const mime = file.type || "application/octet-stream";
      fileUrl = `data:${mime};base64,${bytes.toString("base64")}`;
    } else {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const safeOriginal = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const savedFilename = `${Date.now()}-${safeOriginal}`;
      const fullPath = path.join(uploadDir, savedFilename);
      fs.writeFileSync(fullPath, bytes);
      fileUrl = `/uploads/${savedFilename}`;
    }

    const mediaType = detectMediaType(file.name, file.type || "");
    const id = makeId("MED");
    const now = new Date().toISOString();

    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO media_items (
          id, title, caption, album, media_type, file_url, original_filename,
          mime_type, file_size, tournament_id, uploaded_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        title,
        caption,
        album,
        mediaType,
        fileUrl,
        file.name,
        file.type || "application/octet-stream",
        file.size,
        tournamentId,
        uploadedBy,
        now
      );

    const item = await db.prepare("SELECT * FROM media_items WHERE id = ?").get(id);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("POST /api/media error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  const item = await db
    .prepare("SELECT file_url FROM media_items WHERE id = ?")
    .get<{ file_url: string }>(id);

  if (!process.env.VERCEL && item?.file_url?.startsWith("/uploads/")) {
    const filePath = path.join(process.cwd(), "public", item.file_url);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  await db.prepare("DELETE FROM media_items WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
