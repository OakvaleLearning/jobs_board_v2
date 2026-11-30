import Image from "next/image";

// Both logo files share the same ~3.57:1 aspect ratio.
const ASPECT = 603 / 169;

/** Oakvale brand logo — colour version on light backgrounds, white on dark. */
export default function Logo({
  dark = false,
  size = 26,
}: {
  dark?: boolean;
  /** Visual scale; the rendered logo height is ~1.4× this value. */
  size?: number;
}) {
  const height = Math.round(size * 1.4);
  const width = Math.round(height * ASPECT);

  return (
    <Image
      src={dark ? "/oakvale-logo-white.svg" : "/oakvale-new-300x84.png"}
      alt="Oakvale"
      width={width}
      height={height}
      priority
      style={{ display: "block", width, height }}
    />
  );
}
