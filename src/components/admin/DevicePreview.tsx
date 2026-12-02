"use client";

import { useState } from "react";

const SIZES = {
  mobile: 375,
  tablet: 768,
  desktop: 1280,
} as const;

type Device = keyof typeof SIZES;

export default function DevicePreview({
  children,
}: {
  children: React.ReactNode;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const width = SIZES[device];

  return (
    <div className="border hairline bg-panel">
      <div className="flex items-center justify-between border-b hairline p-3">
        <span className="font-mono text-xs text-dim">LIVE PREVIEW</span>
        <div className="flex gap-1">
          {(Object.keys(SIZES) as Device[]).map((d) => (
            <button
              key={d}
              onClick={() => setDevice(d)}
              className={`font-mono text-xs px-3 py-1.5 border hairline capitalize ${
                device === d ? "bg-bone text-ink" : "text-dim hover:text-bone"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto p-4 bg-ink">
        <div
          className="mx-auto bg-ink border hairline overflow-hidden transition-[width] duration-200"
          style={{ width, maxWidth: "100%" }}
        >
          <div className="origin-top" style={{ width }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
