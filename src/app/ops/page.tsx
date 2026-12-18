"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useApp } from "@/components/AppContext";

export default function OpsRedirectPage() {
  const router = useRouter();
  const { role, authLoading } = useApp();

  useEffect(() => {
    if (authLoading) return;
    router.replace(role === "COACH" ? "/coach" : "/player");
  }, [authLoading, role, router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#1D76D2]" />
    </div>
  );
}
