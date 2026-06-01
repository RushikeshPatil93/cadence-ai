"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { getLibrary, LIBRARY_UPDATE_EVENT } from "@/lib/library";

const navItems = [
  { href: "/manual", label: "Manual Entry" },
  { href: "/import", label: "Import Prospects" },
  { href: "/library", label: "Prospect Library" },
  { href: "/settings", label: "Settings" },
];

export function AppNav() {
  const pathname = usePathname();
  const isGenerating = useAppStore((s) => s.isGenerating);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    function loadCount() {
      try {
        const count = getLibrary().filter((e) => e.enrollment_status === "pending").length;
        setPendingCount(count);
      } catch {
        setPendingCount(0);
      }
    }
    loadCount();
    window.addEventListener(LIBRARY_UPDATE_EVENT, loadCount);
    window.addEventListener("storage", loadCount);
    return () => {
      window.removeEventListener(LIBRARY_UPDATE_EVENT, loadCount);
      window.removeEventListener("storage", loadCount);
    };
  }, []);

  return (
    <header className="bg-[#0A0A0A] sticky top-0 z-50 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex h-14 items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/Cadence-logo.png"
              alt="Rushi's Tech"
              width={200}
              height={56}
              className="h-10 w-auto object-contain"
            />
          </Link>
          <nav
            className={cn(
              "flex items-center gap-1",
              isGenerating && "pointer-events-none opacity-40"
            )}
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-medium transition-colors inline-flex items-center gap-1.5",
                  pathname === item.href || pathname.startsWith(item.href + "/")
                    ? "text-orange-400 bg-white/5"
                    : "text-white/60 hover:text-white hover:bg-white/5"
                )}
              >
                {item.label}
                {item.href === "/library" && pendingCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-orange-500 text-white text-[10px] font-bold leading-none">
                    {pendingCount > 99 ? "99+" : pendingCount}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
