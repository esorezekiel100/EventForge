import Image from "next/image";

export function BrandLogo({
  markSize = 36,
  markOnly = false,
}: {
  markSize?: number;
  markOnly?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image
        src="/eventforge-mark.svg"
        alt={markOnly ? "EventForge" : ""}
        aria-hidden={!markOnly}
        width={markSize}
        height={markSize}
        priority
      />
      {!markOnly && (
        <span className="text-lg font-bold tracking-tight text-[var(--foreground)]">
          Event<span className="text-[var(--accent)]">Forge</span>
        </span>
      )}
    </span>
  );
}
