import * as React from "react";
import { MOONLY_LOGO_URI } from "./moonlyLogo";

/** Moonly Stream: el logo de la app (ver branding/moonly-stream-512.png). */
export function MoonlyFarmMark({
  size = 24,
  className,
}: {
  size?: number;
  className?: string;
}): React.ReactElement {
  return (
    <img
      src={MOONLY_LOGO_URI}
      width={size}
      height={size}
      alt=""
      aria-hidden
      draggable={false}
      className={className}
    />
  );
}
