import React from 'react';

export default function BrandLogo({ showTagline = false, compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-soft">
        <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none" aria-hidden="true">
          {/* Leaf shape */}
          <path
            d="M27.5 8.5C19 8.5 11.5 13.5 9.5 22.5C14.5 23.5 21.5 21 25.5 15.5C27 13.3 27.7 10.9 27.5 8.5Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Leaf vein + AI circuit nodes */}
          <path d="M9.5 26.5C11.5 20.5 16.5 15.5 23.5 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="23.5" cy="12" r="2" fill="#d9f99d" />
          <circle cx="16.5" cy="17.5" r="1.7" fill="#d9f99d" />
          <path d="M16.5 17.5H22" stroke="#d9f99d" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="22.5" cy="17.5" r="1.4" fill="#d9f99d" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-base font-extrabold tracking-tight text-brand-900">GREENMIND</span>
            <span className="rounded-md bg-brand-100 px-1.5 py-0.5 text-[11px] font-bold text-brand-700">AI</span>
          </div>
          {showTagline && (
            <p className="text-[11px] font-medium text-earth-700">Smart Technology. Sustainable Farming.</p>
          )}
        </div>
      )}
    </div>
  );
}
