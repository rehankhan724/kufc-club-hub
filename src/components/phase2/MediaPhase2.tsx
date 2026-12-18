"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Film,
  History,
  Upload,
  Image as ImageIcon,
  Video,
  FileArchive,
  Trash2,
  Download,
  Plus,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import type { HistoryMilestone, MediaItem } from "@/lib/types";

type MediaTab = "VAULT" | "HISTORY";
type AlbumFilter = "ALL" | "MATCHDAY" | "PRACTICE" | "AWAY_TOUR" | "TROPHIES" | "SURPRISE";

export default function MediaAndLegacyPage() {
  const { role, showToast } = useApp();
  const [tab, setTab] = useState<MediaTab>("VAULT");
  const [album, setAlbum] = useState<AlbumFilter>("ALL");

  const [media, setMedia] = useState<MediaItem[]>([]);
  const [milestones, setMilestones] = useState<HistoryMilestone[]>([]);
  const [loading, setLoading] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadAlbum, setUploadAlbum] = useState<Exclude<AlbumFilter, "ALL">>("MATCHDAY");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);

  // History add form
  const [showAddHist, setShowAddHist] = useState(false);
  const [histYear, setHistYear] = useState("2026");
  const [histTitle, setHistTitle] = useState("");
  const [histSub, setHistSub] = useState("");
  const [histDesc, setHistDesc] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [mRes, hRes] = await Promise.all([
        fetch("/api/media", { cache: "no-store" }),
        fetch("/api/history", { cache: "no-store" }),
      ]);
      if (mRes.ok) setMedia((await mRes.json()).items || []);
      if (hRes.ok) setMilestones((await hRes.json()).milestones || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("title", uploadTitle || selectedFile.name);
      fd.append("caption", uploadCaption);
      fd.append("album", uploadAlbum);
      fd.append("uploaded_by", role === "COACH" ? "Coach Ubed R Khan" : "Club Member");

      const res = await fetch("/api/media", { method: "POST", body: fd });
      if (res.ok) {
        setSelectedFile(null);
        setUploadTitle("");
        setUploadCaption("");
        showToast("Media uploaded to Club Vault!");
        loadAll();
      } else {
        showToast("Upload failed. Check file size/format.");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMedia = async (id: string) => {
    const res = await fetch(`/api/media?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Media item removed");
      loadAll();
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        year: histYear,
        title: histTitle,
        subtitle: histSub,
        description: histDesc,
        club_code: "BOTH",
      }),
    });
    if (res.ok) {
      setHistTitle("");
      setHistSub("");
      setHistDesc("");
      setShowAddHist(false);
      showToast("Club History Milestone Added!");
      loadAll();
    }
  };

  const filteredMedia =
    album === "ALL" ? media : media.filter((m) => m.album === album);

  const isWebPlayableVideo = (filename: string, mime: string) => {
    const lower = filename.toLowerCase();
    return (
      mime === "video/mp4" ||
      mime === "video/webm" ||
      mime === "video/ogg" ||
      lower.endsWith(".mp4") ||
      lower.endsWith(".webm") ||
      lower.endsWith(".m4v") ||
      lower.endsWith(".mov")
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#F2B705]">
          Est. 2013 · Archives
        </span>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
          Media Vault & History
        </h1>
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-2 border-b border-white/[0.08] pb-3">
        <button
          onClick={() => setTab("VAULT")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
            tab === "VAULT"
              ? "bg-[#0F5CA8] text-white"
              : "border border-white/[0.08] bg-[#0D131E] text-[#8B98AD] hover:text-white"
          }`}
        >
          <Film className="h-3.5 w-3.5" /> Media Vault (Videos & Photos)
        </button>
        <button
          onClick={() => setTab("HISTORY")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
            tab === "HISTORY"
              ? "bg-[#0F5CA8] text-white"
              : "border border-white/[0.08] bg-[#0D131E] text-[#8B98AD] hover:text-white"
          }`}
        >
          <History className="h-3.5 w-3.5" /> Club History (Since 2013)
        </button>
      </div>

      {tab === "VAULT" ? (
        <div className="space-y-6">
          {/* Upload Box */}
          <form
            onSubmit={handleUpload}
            className="rounded-2xl border border-[#1D76D2]/35 bg-[#0D131E] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F2B705]">
                <Upload className="h-4 w-4" /> Upload Video / Photo (Any Format Supported)
              </p>
              <span className="text-[11px] text-[#8B98AD]">
                MP4, MOV, AVI, MKV, JPG, PNG, WEBP, HEIC & more
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-4">
              <label className="md:col-span-2 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-white/20 bg-[#070A0F] px-3.5 py-2.5 text-xs text-[#CBD5E1] hover:border-[#F2B705]">
                <span className="truncate">
                  {selectedFile
                    ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                    : "Choose any photo, video, or match reel..."}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*,*/*"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
                <span className="ml-2 shrink-0 rounded bg-[#0F5CA8] px-2 py-0.5 text-[10px] font-bold text-white">
                  Browse
                </span>
              </label>

              <input
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Title (e.g. Mhow Final Winning Goal)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />

              <select
                value={uploadAlbum}
                onChange={(e) =>
                  setUploadAlbum(e.target.value as Exclude<AlbumFilter, "ALL">)
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="MATCHDAY">Matchday</option>
                <option value="PRACTICE">Practice Session</option>
                <option value="AWAY_TOUR">Outstation Tour</option>
                <option value="TROPHIES">Trophies & Awards</option>
                <option value="SURPRISE">Surprise Moments</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Caption / match details (optional)"
                className="flex-1 rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="rounded-xl bg-[#F2B705] px-5 py-2 text-xs font-bold text-[#070A0F] disabled:opacity-40 cursor-pointer"
              >
                {uploading ? "Uploading..." : "Upload to Vault"}
              </button>
            </div>
          </form>

          {/* Album Filters */}
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "MATCHDAY", "PRACTICE", "AWAY_TOUR", "TROPHIES", "SURPRISE"] as const).map(
              (a) => (
                <button
                  key={a}
                  onClick={() => setAlbum(a)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    album === a
                      ? "bg-[#F2B705] text-[#070A0F]"
                      : "border border-white/10 bg-[#0D131E] text-[#8B98AD] hover:text-white"
                  }`}
                >
                  {a.replace("_", " ")}
                </button>
              )
            )}
          </div>

          {/* Media Grid */}
          {loading ? (
            <div className="h-48 animate-pulse rounded-2xl bg-[#0D131E]" />
          ) : filteredMedia.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0D131E] p-10 text-center">
              <ImageIcon className="mx-auto h-8 w-8 text-[#8B98AD]" />
              <p className="mt-2 text-sm font-bold text-white">No media uploaded in this album yet</p>
              <p className="mt-1 text-xs text-[#8B98AD]">
                Upload ground practice clips, match photos, ya tour highlights upar se!
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMedia.map((item) => (
                <div
                  key={item.id}
                  className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D131E]"
                >
                  <div
                    onClick={() => setPreviewItem(item)}
                    className="relative flex h-52 cursor-pointer items-center justify-center overflow-hidden bg-[#070A0F]"
                  >
                    {item.media_type === "IMAGE" ? (
                      <img
                        src={item.file_url}
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : item.media_type === "VIDEO" &&
                      isWebPlayableVideo(item.original_filename, item.mime_type) ? (
                      <video
                        src={item.file_url}
                        controls
                        className="h-full w-full object-cover"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <div className="p-4 text-center">
                        {item.media_type === "VIDEO" ? (
                          <Video className="mx-auto h-9 w-9 text-[#F2B705]" />
                        ) : (
                          <FileArchive className="mx-auto h-9 w-9 text-[#68B2FF]" />
                        )}
                        <p className="mt-2 text-xs font-bold text-white truncate max-w-52">
                          {item.original_filename}
                        </p>
                        <p className="mt-1 text-[10px] text-[#8B98AD]">
                          Raw format saved safely · Click Download
                        </p>
                      </div>
                    )}
                    <span className="absolute left-2.5 top-2.5 rounded bg-black/75 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                      {item.album.replace("_", " ")}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{item.title}</p>
                      {item.caption && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#8B98AD]">
                          {item.caption}
                        </p>
                      )}
                      <p className="mt-1 text-[10px] text-[#64748B]">
                        By {item.uploaded_by} · {item.created_at.slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={item.file_url}
                        download={item.original_filename}
                        className="rounded-lg bg-white/[0.06] p-1.5 text-[#CBD5E1] hover:bg-[#0F5CA8] hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      {role === "COACH" && (
                        <button
                          onClick={() => handleDeleteMedia(item.id)}
                          className="rounded-lg bg-white/[0.06] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* CLUB HISTORY TIMELINE */
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                Our Journey · 2013 to Present
              </h2>
              <p className="text-xs text-[#8B98AD]">
                Khajrana United FC (Est. 2013) under Coach Ubed R Khan
              </p>
            </div>
            {role === "COACH" && (
              <button
                onClick={() => setShowAddHist((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F2B705] px-3.5 py-2 text-xs font-bold text-[#070A0F] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </button>
            )}
          </div>

          {showAddHist && role === "COACH" && (
            <form
              onSubmit={handleAddMilestone}
              className="grid gap-3 rounded-2xl border border-[#F2B705]/35 bg-[#0D131E] p-4 sm:grid-cols-3"
            >
              <input
                value={histYear}
                onChange={(e) => setHistYear(e.target.value)}
                placeholder="Year (e.g. 2026)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={histTitle}
                onChange={(e) => setHistTitle(e.target.value)}
                placeholder="Milestone Title"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={histSub}
                onChange={(e) => setHistSub(e.target.value)}
                placeholder="Location / Subtitle"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <textarea
                value={histDesc}
                onChange={(e) => setHistDesc(e.target.value)}
                placeholder="Describe this club achievement..."
                rows={2}
                className="sm:col-span-3 rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded-xl bg-[#0F5CA8] py-2 text-xs font-bold text-white"
              >
                Save Milestone
              </button>
            </form>
          )}

          <div className="relative space-y-5 pl-6 before:absolute before:left-2.5 before:top-2 before:h-[calc(100%-16px)] before:w-0.5 before:bg-gradient-to-b before:from-[#F2B705] before:via-[#0F5CA8] before:to-transparent">
            {milestones.map((m) => (
              <div
                key={m.id}
                className="relative rounded-2xl border border-white/[0.08] bg-[#0D131E] p-5"
              >
                <span className="absolute -left-[22px] top-6 h-3.5 w-3.5 rounded-full border-2 border-[#070A0F] bg-[#F2B705]" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-extrabold text-[#F2B705]">
                      {m.year}
                    </span>
                    <span className="rounded bg-[#0F5CA8]/30 px-2 py-0.5 text-[10px] font-bold text-[#7CC0FF]">
                      KUFC
                    </span>
                  </div>
                  {m.highlight_badge && (
                    <span className="rounded-md border border-[#F2B705]/30 bg-[#F2B705]/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                      {m.highlight_badge}
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 font-display text-2xl font-bold text-white">{m.title}</h3>
                <p className="text-xs font-semibold text-[#68B2FF]">{m.subtitle}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{m.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Image Lightbox Preview */}
      {previewItem && previewItem.media_type === "IMAGE" && (
        <div
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div className="relative max-w-3xl">
            <button
              onClick={() => setPreviewItem(null)}
              className="absolute -right-2 -top-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewItem.file_url}
              alt={previewItem.title}
              className="max-h-[82vh] rounded-2xl border border-white/15 object-contain"
            />
            <p className="mt-2 text-center text-sm font-bold text-white">{previewItem.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
