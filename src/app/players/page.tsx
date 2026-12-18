"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  Search,
  UserPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import type { GroupTier, Player } from "@/lib/types";

export default function PlayersDirectoryPage() {
  const { role, showToast } = useApp();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [gradeFilter, setGradeFilter] = useState<"ALL" | GroupTier>("ALL");
  const [search, setSearch] = useState("");

  // Coach Add / Edit state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [positionInput, setPositionInput] = useState("");
  const [gradeInput, setGradeInput] = useState<GroupTier>("C");

  const loadPlayers = useCallback(async () => {
    try {
      const res = await fetch("/api/players", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setPlayers(json.players || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadPlayers();
    }, 0);
    return () => clearTimeout(t);
  }, [loadPlayers]);

  const activePlayers = players.filter(
    (p) => p.category !== "OLD" && p.id !== "PLR-COACH-01"
  );

  const countByGrade = {
    ALL: activePlayers.length,
    A: activePlayers.filter((p) => p.group_tier === "A").length,
    B: activePlayers.filter((p) => p.group_tier === "B").length,
    C: activePlayers.filter((p) => p.group_tier === "C").length,
  };

  const searchLower = search.trim().toLowerCase();
  const visiblePlayers = activePlayers.filter((p) => {
    if (gradeFilter !== "ALL" && p.group_tier !== gradeFilter) return false;
    if (!searchLower) return true;
    return (
      p.name.toLowerCase().includes(searchLower) ||
      (p.position || "").toLowerCase().includes(searchLower)
    );
  });

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;

    try {
      if (editingId) {
        const res = await fetch(`/api/players/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: nameInput.trim(),
            position: positionInput.trim().toUpperCase(),
            group_tier: gradeInput,
          }),
        });
        if (res.ok) {
          showToast(`${nameInput.trim()} updated`);
          setEditingId(null);
          setNameInput("");
          setPositionInput("");
          setShowForm(false);
          loadPlayers();
        } else {
          showToast("Error: Could not update player");
        }
        return;
      }

      const nextNum =
        players.reduce((m, p) => Math.max(m, Number(p.jersey_number) || 0), 0) + 1;
      const res = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameInput.trim(),
          age: gradeInput === "A" ? 20 : gradeInput === "B" ? 15 : 11,
          jersey_number: Math.min(999, nextNum),
          position: positionInput.trim().toUpperCase(),
          group_tier: gradeInput,
          category: "PRESENT",
        }),
      });
      if (res.ok) {
        const posText = positionInput.trim()
          ? ` (${positionInput.trim().toUpperCase()})`
          : "";
        showToast(`${nameInput.trim()}${posText} · Grade ${gradeInput} added`);
        setNameInput("");
        setPositionInput("");
        setShowForm(false);
        loadPlayers();
      } else {
        showToast("Error: Name min 2 chars required");
      }
    } catch {
      showToast("Network error: Player not saved");
    }
  };

  const handleDelete = async (p: Player) => {
    try {
      const res = await fetch(`/api/players/${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast(`${p.name} removed`);
        if (editingId === p.id) {
          setEditingId(null);
          setShowForm(false);
        }
        loadPlayers();
      } else {
        showToast("Error: Could not remove player");
      }
    } catch {
      showToast("Network error: Could not remove player");
    }
  };

  const gradeBadgeClass = (g: GroupTier) =>
    g === "A"
      ? "bg-[#F2B705]/20 text-[#F2B705]"
      : g === "B"
      ? "border border-white/10 bg-[#161D2B] text-[#E2E8F0]"
      : "bg-white/[0.08] text-[#CBD5E1]";

  const sectionsToShow: GroupTier[] =
    gradeFilter === "ALL" ? ["A", "B", "C"] : [gradeFilter];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
            Khajrana United FC · Squad
          </span>
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F8FAFC] sm:text-3xl">
            Players ({countByGrade.ALL})
          </h1>
        </div>

        {role === "COACH" && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setNameInput("");
              setPositionInput("");
              setGradeInput(gradeFilter === "ALL" ? "C" : gradeFilter);
              setShowForm(!showForm);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2B705] px-3.5 py-2 text-xs font-bold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Player</span>
          </button>
        )}
      </div>

      {/* Coach Add / Edit Form */}
      {role === "COACH" && showForm && (
        <form
          onSubmit={handleSavePlayer}
          className="space-y-2.5 rounded-2xl border border-[#F2B705]/30 bg-[#10151F] p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F2B705]">
              {editingId ? "Edit Player" : "Add New Player"}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-xs text-[#8E9BAE] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Player Name"
              className="w-full rounded-xl border border-white/12 bg-[#090C11] px-3 py-2 text-xs text-white sm:col-span-2"
              required
            />
            <input
              value={positionInput}
              onChange={(e) => setPositionInput(e.target.value)}
              placeholder="Position (optional: GK, CB...)"
              className="w-full rounded-xl border border-white/12 bg-[#090C11] px-3 py-2 font-mono-num text-xs uppercase text-white"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1.5">
              {(["A", "B", "C"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeInput(g)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    gradeInput === g
                      ? "border-[#F2B705] bg-[#F2B705]/20 text-[#F2B705]"
                      : "border-white/10 bg-[#090C11] text-[#8E9BAE]"
                  }`}
                >
                  Grade {g}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#F2B705] px-4 py-2 text-xs font-bold text-[#090C11] cursor-pointer"
            >
              {editingId ? "Update" : "Save Player"}
            </button>
          </div>
        </form>
      )}

      {/* Grade Filter Bar + Search */}
      <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#10151F] p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "A", "B", "C"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                gradeFilter === g
                  ? "bg-[#F2B705] text-[#090C11]"
                  : "border border-white/10 bg-[#090C11] text-[#8E9BAE] hover:text-white"
              }`}
            >
              {g === "ALL" ? `All (${countByGrade.ALL})` : `Grade ${g} (${countByGrade[g]})`}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player name or position..."
            className="w-full rounded-xl border border-white/10 bg-[#090C11] py-2 pl-8 pr-3 text-xs text-white placeholder:text-[#64748B]"
          />
        </div>
      </div>

      {/* Loading / Empty */}
      {loading && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D131E] p-6 text-center text-xs text-[#8B98AD]">
          Loading players...
        </div>
      )}

      {!loading && visiblePlayers.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0D131E] p-6 text-center">
          <Users className="mx-auto h-6 w-6 text-[#64748B]" />
          <p className="mt-2 text-sm font-bold text-white">No Players Found</p>
          <p className="mt-1 text-xs text-[#8B98AD]">
            {role === "COACH"
              ? "Tap Add Player above to add players."
              : "No matching players in this grade."}
          </p>
        </div>
      )}

      {/* Players Grouped by Grade A / B / C */}
      {!loading &&
        sectionsToShow.map((g) => {
          const list = visiblePlayers.filter((p) => p.group_tier === g);
          if (list.length === 0) return null;
          return (
            <section key={g} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  Grade {g}
                </h2>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold ${gradeBadgeClass(
                    g
                  )}`}
                >
                  {list.length} Players
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#10151F] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug text-white">
                        {p.name}
                        {p.position && (
                          <span className="ml-1.5 font-mono-num text-xs font-semibold text-[#8B98AD]">
                            ({p.position})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${gradeBadgeClass(
                          p.group_tier
                        )}`}
                      >
                        Grade {p.group_tier}
                      </span>
                      {role === "COACH" && (
                        <>
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => {
                              setEditingId(p.id);
                              setNameInput(p.name);
                              setPositionInput(p.position || "");
                              setGradeInput(p.group_tier);
                              setShowForm(true);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className="rounded-md bg-white/[0.05] p-1.5 text-[#8B98AD] hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Remove"
                            onClick={() => handleDelete(p)}
                            className="rounded-md bg-white/[0.05] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}
