"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Switches between the dashboard (/) and the short animated version (/watch). */
export function ViewToggle() {
  const path = usePathname() ?? "/";
  const watching = path.startsWith("/watch");
  return (
    <nav className="toggle" aria-label="View">
      <Link href="/" aria-current={watching ? undefined : "page"}>Dashboard</Link>
      <Link href="/watch/" aria-current={watching ? "page" : undefined}>Watch · about 45s</Link>
    </nav>
  );
}
