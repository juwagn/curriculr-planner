"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"
import {
  captureFocusTargets,
  registerFocusTargets,
  restoreFocus,
} from "./dialog-focus"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/30 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

/** Remembers the opener; rendered inside the content so it mounts with every opening. */
function FocusTargetsKeeper({
  targetsRef,
}: {
  targetsRef: React.RefObject<HTMLElement[]>
}) {
  const [targets] = React.useState(captureFocusTargets)
  const ref = React.useRef<HTMLSpanElement>(null)
  React.useLayoutEffect(() => {
    targetsRef.current = targets
    const dialog = ref.current?.closest('[data-slot="dialog-content"]')
    if (dialog) registerFocusTargets(dialog, targets)
  }, [targets, targetsRef])
  return <span ref={ref} hidden />
}

const isToast = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-sonner-toaster]") !== null

/**
 * Never taller than the viewport: the title row and the close button stay put,
 * the body scrolls and `DialogFooter` sticks to its lower edge.
 * `scrollBody={false}` is for dialogs with their own scrolling panes; children
 * then lay themselves out in the flex column.
 * Width: `max-w-sm` unless the dialog passes its own unprefixed `max-w-*`.
 */
function DialogContent({
  className,
  children,
  showCloseButton = true,
  scrollBody = true,
  onCloseAutoFocus,
  onFocus,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  scrollBody?: boolean
}) {
  const targetsRef = React.useRef<HTMLElement[]>([])
  const items = React.Children.toArray(children)
  const first = items[0]
  const hasHeader =
    React.isValidElement(first) &&
    (first.type === DialogTitle || first.type === DialogHeader)

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[var(--radius-card)] bg-popover text-sm text-popover-foreground shadow-[var(--shadow-modal)] ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className
        )}
        onInteractOutside={(event) => {
          onInteractOutside?.(event)
          // Toasts lie above the dialog and stay usable.
          if (isToast(event.detail.originalEvent.target)) event.preventDefault()
        }}
        onFocus={(event) => {
          onFocus?.(event)
          // The focus trap wraps around with preventScroll, which can leave the field out of sight.
          // The sticky footer is always visible; scrolling to it would only move the body.
          const { target, currentTarget } = event
          if (target !== currentTarget && currentTarget.contains(target) && !target.closest('[data-slot="dialog-footer"]')) {
            target.scrollIntoView?.({ block: "nearest", inline: "nearest" })
          }
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          restoreFocus(event.currentTarget as Element | null, targetsRef.current)
        }}
        {...props}
      >
        <FocusTargetsKeeper targetsRef={targetsRef} />
        {scrollBody ? (
          <>
            {(hasHeader || showCloseButton) && (
              <div className="flex min-h-13 shrink-0 items-center py-2 pr-16 pl-4">
                {hasHeader && first}
              </div>
            )}
            <div
              data-slot="dialog-body"
              className="relative flex min-h-0 flex-col gap-4 overflow-y-auto scroll-pb-20 px-4 pt-1 pb-4 *:shrink-0 has-data-[slot=dialog-footer]:pb-0"
            >
              {hasHeader ? items.slice(1) : items}
            </div>
          </>
        ) : (
          children
        )}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button
              variant="ghost"
              className="absolute top-1.5 right-2"
              size="icon-sm"
            >
              <XIcon
              />
              <span className="sr-only">Schließen</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-2 border-t bg-muted px-4 py-3",
        // low windows (high zoom): keep the buttons in one compact row
        "[@media(max-height:480px)]:py-1.5 [@media(max-height:480px)]:*:data-[slot=button]:h-9 [@media(max-height:480px)]:*:data-[slot=button]:px-2 [@media(max-height:480px)]:*:data-[slot=button]:text-xs",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Schließen</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-[15px] leading-[1.3] font-semibold text-[var(--color-marine-800)]",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
