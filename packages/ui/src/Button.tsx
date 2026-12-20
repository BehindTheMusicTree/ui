"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "./class-name";

const buttonVariants = cva(
  "flex items-center justify-center rounded font-medium [@media(pointer:coarse)]:min-h-[var(--layout-touch-target)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-black text-white hover:bg-black/80",
        outline:
          "border border-[var(--color-neutral-300)] text-[var(--color-neutral-700)] hover:bg-[var(--color-neutral-100)]",
        danger: "bg-[var(--color-red-600)] text-white hover:bg-[var(--color-red-700)]",
        secondary:
          "bg-[var(--color-neutral-200)] text-[var(--color-neutral-700)] hover:bg-[var(--color-neutral-300)]",
      },
      size: {
        default: "px-4 py-2",
        sm: "px-2 py-1 text-sm",
        lg: "px-6 py-3 text-lg",
        icon: "p-2 [@media(pointer:coarse)]:min-w-[var(--layout-touch-target)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Shows a spinner and blocks click activation while an action is in flight. The button stays focusable. */
  pending?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, pending = false, onClick, children, ...otherProps }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), pending && "relative aria-busy:cursor-progress", className)}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      // Only wrap when pending: a handler on every button makes static server-rendered buttons unserializable.
      // Also cancels implicit form submission, which dispatches a click on the submit button.
      onClick={pending ? (event) => event.preventDefault() : onClick}
      {...otherProps}
    >
      {/* `contents` keeps the children as direct flex items of the button, so layout is unchanged until pending. */}
      <span
        className={cn(
          pending
            ? "flex items-center justify-center opacity-0 transition-opacity duration-200 delay-300 motion-reduce:transition-none"
            : "contents",
        )}
      >
        {children}
      </span>
      {/* Always mounted so its 300 ms fade-in delay applies; zero-sized while idle so it cannot affect layout. */}
      <LoaderCircle
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 m-auto transition-opacity duration-200 motion-reduce:transition-none",
          pending ? "h-4 w-4 animate-spin opacity-100 delay-300 motion-reduce:animate-none" : "h-0 w-0 opacity-0",
        )}
      />
    </button>
  ),
);
Button.displayName = "Button";
