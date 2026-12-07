"use client";

import { useTheme } from "next-themes";
import { Laptop, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <span className="inline-flex size-10 items-center justify-center rounded-xl border bg-[var(--surface)] text-[var(--muted)]">
        <Laptop aria-hidden="true" size={17} />
      </span>
    );
  }

  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const Icon = resolvedTheme === "dark" ? Moon : Sun;

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      onClick={() => setTheme(nextTheme)}
      className="inline-flex size-10 items-center justify-center rounded-xl border bg-[var(--surface)] text-[var(--muted)] transition hover:text-[var(--foreground)]"
    >
      <Icon aria-hidden="true" size={17} />
    </button>
  );
}
