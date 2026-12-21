import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[14px] border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[transform,background-color,box-shadow,border-color,color] duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]",
        outline:
          "border-[var(--control-border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)] aria-expanded:bg-[var(--surface-2)]",
        secondary:
          "bg-[var(--surface-2)] text-[var(--text)] hover:bg-[color-mix(in_srgb,var(--surface-2),var(--text)_6%)] aria-expanded:bg-[var(--surface-2)]",
        ghost:
          "hover:bg-[var(--surface-2)] hover:text-[var(--text)] aria-expanded:bg-[var(--surface-2)]",
        destructive:
          "bg-[var(--danger)] text-white hover:bg-[var(--danger-ink)] focus-visible:border-[var(--danger)] focus-visible:ring-[var(--danger)]/30",
        link: "text-[var(--primary-ink)] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "min-h-11 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-8 gap-1 rounded-[10px] px-2.5 text-xs in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
        sm: "min-h-9 gap-1.5 rounded-[12px] px-3 text-sm in-data-[slot=button-group]:rounded-lg",
        lg: "min-h-12 gap-2 px-5 text-base has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-11",
        "icon-xs":
          "size-8 rounded-[10px] [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-9 rounded-[12px]",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
