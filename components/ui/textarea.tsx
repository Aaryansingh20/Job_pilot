import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-[#0b0d14] dark:border-white/[0.10] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-white/[0.18] dark:focus-visible:border-[var(--accent,var(--primary))] dark:focus-visible:bg-[#0e121d] dark:focus-visible:ring-2 dark:focus-visible:ring-[var(--accent,var(--primary))]/25 dark:transition-[color,background-color,border-color,box-shadow] dark:duration-200 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
