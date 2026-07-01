const FALLBACK = "#8A8F98";

export default function Monogram({
  name,
  color,
  size = "md",
}: {
  name: string;
  color?: string | null;
  size?: "sm" | "md";
}) {
  const tone = color || FALLBACK;
  const box = size === "sm" ? "h-6 w-6 rounded text-[11px]" : "h-9 w-9 rounded-md text-sm";
  return (
    <span
      aria-hidden
      className={`flex shrink-0 select-none items-center justify-center border font-mono font-medium ${box}`}
      style={{
        color: tone,
        borderColor: `${tone}55`,
        backgroundColor: `${tone}1a`,
      }}
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}
