import { ImageResponse } from "next/og";

export const alt = "Verbatim — the daily quote game. One quote. Five chances.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#ffffff",
        color: "#191919",
      }}
    >
      <svg width="120" height="120" viewBox="0 0 64 64">
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="13"
          fill="white"
          stroke="#d8d8d8"
          strokeWidth="2"
        />
        <g fill="#111" transform="translate(0 -4)">
          <path d="M15 23h14v12c0 8-4 12-12 14v-6c4-1 6-3 6-7h-8z" />
          <path d="M35 23h14v12c0 8-4 12-12 14v-6c4-1 6-3 6-7h-8z" />
        </g>
      </svg>
      <div
        style={{
          fontSize: 150,
          fontWeight: 700,
          letterSpacing: "-4px",
          marginTop: 20,
        }}
      >
        verbatim.
      </div>
      <div style={{ fontSize: 40, color: "#777777", marginTop: 8 }}>
        The daily quote game · One quote. Five chances.
      </div>
    </div>,
    size,
  );
}
