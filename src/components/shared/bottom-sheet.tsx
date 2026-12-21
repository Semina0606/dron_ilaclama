"use client";

import type { ReactNode } from "react";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: BottomSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          "max-h-[85dvh] rounded-t-[24px] border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-6 pt-2 text-[var(--text)] shadow-[var(--shadow-lg)]",
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[var(--border)]"
        />
        <SheetHeader className="px-1 py-2 text-left">
          <SheetTitle className="text-lg font-bold text-[var(--text)]">
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-sm text-[var(--text-muted)]">
              {description}
            </SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="overflow-y-auto px-1 py-2">{children}</div>
        {footer ? (
          <SheetFooter className="border-t border-[var(--border)] px-1 pt-3 pb-0">
            {footer}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
