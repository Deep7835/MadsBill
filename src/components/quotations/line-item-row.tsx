"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, ArrowUp01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import type { UseFormRegister, FieldErrors, UseFormSetValue } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { UnitConverter } from "@/components/calculator/unit-converter";
import { calcLine } from "@/lib/calc";
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn, groupByCategory } from "@/lib/utils";
import type { Product } from "@/lib/types/database";
import type { QuotationFormValues } from "@/lib/validations/quotation";

interface LineItemRowProps {
  index: number;
  register: UseFormRegister<QuotationFormValues>;
  setValue?: UseFormSetValue<QuotationFormValues>;
  errors?: FieldErrors<QuotationFormValues>["items"];
  products: Product[];
  value: NonNullable<QuotationFormValues["items"]>[number];
  onProductChange: (index: number, productId: string) => void;
  onRemove: (index: number) => void;
  removable: boolean;
  /** Move this line one place up / down; undefined at either end. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** False on a non-GST document — the per-line GST picker is hidden. */
  gstEnabled?: boolean;
}

export function LineItemRow({
  index,
  register,
  setValue,
  errors,
  products,
  value,
  onProductChange,
  onRemove,
  removable,
  onMoveUp,
  onMoveDown,
  gstEnabled = true,
}: LineItemRowProps) {
  const itemErrors = Array.isArray(errors) ? errors[index] : undefined;
  const isSqft = value?.rate_type === "sqft";
  const product = products.find((p) => p.id === value?.product_id);

  const { area, amount, rate, discount, slabThreshold } = calcLine({
    rate_type: isSqft ? "sqft" : "piece",
    width: value?.width,
    height: value?.height,
    qty: value?.qty,
    rate: value?.rate,
    gst_percent: gstEnabled ? value?.gst_percent : 0,
    slabs: product,
  });

  const grouped = groupByCategory(products);

  const fieldError = (message?: string) =>
    message ? <p className="mt-1 text-xs font-medium text-destructive">{message}</p> : null;

  function handleApplyConvertedUnit(widthFt: number, heightFt: number) {
    if (setValue) {
      setValue(`items.${index}.width`, widthFt, { shouldValidate: true, shouldDirty: true });
      setValue(`items.${index}.height`, heightFt, { shouldValidate: true, shouldDirty: true });
    }
  }

  const isCustom = !value?.product_id;

  return (
    <div className="group/line rounded-xl border border-border bg-card transition-[border-color,box-shadow] duration-150 focus-within:border-primary/40 focus-within:shadow-[0_0_0_3px_rgb(79_70_229/0.08)]">
      {/* Toolbar: which line, how it is priced, and the line's own tools. */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-border">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 rounded-r-none text-muted-foreground"
              onClick={onMoveUp}
              disabled={!onMoveUp}
              aria-label={`Move item ${index + 1} up`}
              title="Move up"
            >
              <HugeiconsIcon icon={ArrowUp01Icon} className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 rounded-l-none border-l border-border text-muted-foreground"
              onClick={onMoveDown}
              disabled={!onMoveDown}
              aria-label={`Move item ${index + 1} down`}
              title="Move down"
            >
              <HugeiconsIcon icon={ArrowDown01Icon} className="size-4" />
            </Button>
          </div>
          <span className="text-[13px] font-semibold tabular-nums text-foreground">Item {index + 1}</span>
          {isCustom ? (
            <Badge variant="outline" className="h-5 px-1.5 text-[11px] font-medium text-muted-foreground">
              Custom
            </Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          <SegmentedControl
            value={isSqft ? "sqft" : "piece"}
            onChange={(val) =>
              setValue?.(`items.${index}.rate_type`, val, { shouldValidate: true, shouldDirty: true })
            }
            aria-label={`Pricing unit for item ${index + 1}`}
            segments={[
              { value: "sqft", label: "Per sq.ft." },
              { value: "piece", label: "Per piece" },
            ]}
          />
          <UnitConverter
            onApply={handleApplyConvertedUnit}
            triggerLabel="CM / in"
            variant="ghost"
            size="sm"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onRemove(index)}
            disabled={!removable}
            aria-label={`Remove item ${index + 1}`}
          >
            <HugeiconsIcon icon={Delete02Icon} className="size-4" />
          </Button>
        </div>
      </div>

      <div className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Product */}
          <div className="lg:col-span-4">
            <Label className="text-xs font-medium text-muted-foreground">Product</Label>
            <Select
              value={value?.product_id ?? (value?.description ? "custom" : "")}
              onValueChange={(productId) => onProductChange(index, productId)}
            >
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select product" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="custom" className="font-medium">
                    Custom item — type any name
                  </SelectItem>
                </SelectGroup>
                <Separator className="my-1" />
                {grouped.map(([category, items]) => (
                  <SelectGroup key={category}>
                    <SelectLabel>{category}</SelectLabel>
                    {items.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            {fieldError(itemErrors?.product_id?.message)}
          </div>

          {/* Description */}
          <div className="lg:col-span-8">
            <Label className="text-xs font-medium text-muted-foreground">Description</Label>
            <Input
              className="mt-1"
              placeholder="Shop board – front side"
              aria-invalid={!!itemErrors?.description}
              {...register(`items.${index}.description` as const)}
            />
            {fieldError(itemErrors?.description?.message)}
          </div>
        </div>

        {/* Measurements sit on one row: 7 columns for sq.ft. lines, 6 for piece lines (no area). */}
        <div
          className={cn(
            "mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3",
            isSqft ? "lg:grid-cols-7" : "lg:grid-cols-6",
          )}
        >
          {/* Size is on every line: it prices sqft lines and is a plain note on piece lines. */}
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Width (ft){isSqft ? "" : " · optional"}
            </Label>
            <Input
              className="mt-1"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              aria-invalid={!!itemErrors?.width}
              {...register(`items.${index}.width` as const)}
            />
            {fieldError(itemErrors?.width?.message)}
          </div>
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Height (ft){isSqft ? "" : " · optional"}
            </Label>
            <Input
              className="mt-1"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              aria-invalid={!!itemErrors?.height}
              {...register(`items.${index}.height` as const)}
            />
            {fieldError(itemErrors?.height?.message)}
          </div>
          {isSqft ? (
            <div>
              <Label className="text-xs font-medium text-muted-foreground">Area (sq.ft.)</Label>
              <div className="mt-1 flex h-9 items-center rounded-lg bg-muted px-3 text-sm tabular-nums text-muted-foreground">
                {formatNumber(area ?? 0)}
              </div>
            </div>
          ) : null}

          <div>
            <Label className="text-xs font-medium text-muted-foreground">{isSqft ? "Qty" : "Pcs"}</Label>
            <Input
              className="mt-1"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              aria-invalid={!!itemErrors?.qty}
              {...register(`items.${index}.qty` as const)}
            />
            {fieldError(itemErrors?.qty?.message)}
          </div>

          {/* Editable Rate Column */}
          <div>
            <Label className="text-xs font-medium text-muted-foreground">
              Rate {isSqft ? "/ sq.ft." : "/ piece"}
            </Label>
            <Input
              className="mt-1 font-medium tabular-nums"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="0.00"
              aria-invalid={!!itemErrors?.rate}
              {...register(`items.${index}.rate` as const, { valueAsNumber: true })}
            />
            {discount > 0 ? (
              <p className="mt-1 text-xs font-medium text-[var(--success)]">
                {slabThreshold}+ sq.ft. slab applied (−{formatCurrency(discount)}/sq.ft.)
              </p>
            ) : null}
          </div>

          {/* GST % Dropdown — hidden entirely on a non-GST document */}
          <div className={gstEnabled ? undefined : "hidden"}>
            <Label className="text-xs font-medium text-muted-foreground">GST %</Label>
            <Select
              value={String(Number(value?.gst_percent ?? 18))}
              onValueChange={(val) => {
                if (setValue) {
                  setValue(`items.${index}.gst_percent`, Number(val), {
                    shouldValidate: true,
                    shouldDirty: true,
                  });
                }
              }}
            >
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="GST %" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">0%</SelectItem>
                <SelectItem value="5">5%</SelectItem>
                <SelectItem value="12">12%</SelectItem>
                <SelectItem value="18">18%</SelectItem>
                <SelectItem value="28">28%</SelectItem>
                {!["0", "5", "12", "18", "28"].includes(String(Number(value?.gst_percent ?? 18))) ? (
                  <SelectItem value={String(Number(value?.gst_percent ?? 18))}>
                    {Number(value?.gst_percent)}%
                  </SelectItem>
                ) : null}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col justify-end">
            <Label className="block text-right text-xs font-medium text-muted-foreground">Amount</Label>
            <div className="mt-1 flex h-9 items-center justify-end text-[15px] font-semibold tabular-nums text-foreground">
              {formatCurrency(amount)}
            </div>
          </div>
        </div>

        <p className="mt-3 border-t border-dashed border-border pt-3 text-xs text-muted-foreground">
          {product ? (
            <>
              Priced from <span className="font-medium text-foreground">{product.name}</span> — edit the
              rate in Products &amp; Rates.
            </>
          ) : (
            <>Select a product to price this line. Rates are managed in Products &amp; Rates.</>
          )}
        </p>
      </div>
    </div>
  );
}
