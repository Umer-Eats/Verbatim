"use client";

import { memo, useEffect, useState, type CSSProperties } from "react";

// Keep the title independent of the once-per-second countdown updates.
export const AnimatedTitle = memo(function AnimatedTitle() {
  const [rotations, setRotations] = useState([-7, 3, -3, 5, -4, 3, -5, 7]);
  useEffect(() => {
    setRotations(Array.from({ length: 8 }, () => Math.random() * 12 - 6));
  }, []);

  return (
    <h1 className="falling-title" id="hero-title" aria-label="Verbatim">
      {"verbatim".split("").map((letter, index) => (
        <span
          aria-hidden="true"
          key={index}
          style={
            {
              "--tilt": `${rotations[index]}deg`,
              "--drop": `${14 - Math.pow(index - 3.5, 2) * 1.8}px`,
              "--delay": `${index * 65}ms`,
              "--float-duration": `${(3.4 + index * 0.185) / 3}s`,
            } as CSSProperties
          }
        >
          <span className="letter-life">{letter}</span>
        </span>
      ))}
      <span className="title-period" aria-hidden="true">
        .
      </span>
    </h1>
  );
});
