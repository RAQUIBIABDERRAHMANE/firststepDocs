"use client";

import * as React from "react";
import { CountingNumber } from "@animate-ui/react/primitives/texts/counting-number";
import { cn } from "@/lib/utils";

/**
 * ReUI house reveal: one entrance per view, CSS-first, 8px, 200ms.
 * `motion-reduce:animate-none` leaves the content at its resting state, so
 * nothing ever waits hidden for an animation that will not play.
 */
const ENTRANCE =
  "animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none";

/** The single page-level entrance. Wrap the page container with it. */
export function PageEnter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn(className, ENTRANCE)}>{children}</div>;
}

/** A stat that counts up to its value instead of appearing as a dead number. */
export function StatValue({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <span className={className}>
      <CountingNumber number={value} />
    </span>
  );
}

/** Same, for money totals: counts the amount, keeps the currency suffix. */
export function StatCurrency({
  value,
  currency,
  className,
}: {
  value: number;
  currency: string;
  className?: string;
}) {
  return (
    <span className={className}>
      <CountingNumber
        number={value}
        decimalPlaces={2}
        thousandSeparator=" "
        decimalSeparator=","
      />
      <span className="ml-1.5 align-baseline text-base font-medium text-[#64748B]">
        {currency}
      </span>
    </span>
  );
}
