import { Check, CircleAlert, Info } from "lucide-react";
import type { ServiceOffering } from "@/lib/api-types";
import { ServiceIcon, serviceDeviceLabel } from "@/components/ui/service-icon";
import { formatFee } from "@/lib/format";

interface Props {
  readonly services: readonly ServiceOffering[];
  readonly value: string | null;
  readonly onChange: (serviceId: string) => void;
  readonly error?: string | undefined;
}

export function ServicePicker({ services, value, onChange, error }: Props) {
  return (
    <fieldset aria-describedby={error ? "service-error fee-note" : "fee-note"}>
      <legend className="mb-1 text-xl font-extrabold tracking-[-0.015em]">Choose a device</legend>
      <p
        id="fee-note"
        className="text-muted mb-3 flex max-w-[60ch] items-center gap-1.5 text-sm sm:mb-4"
      >
        <Info aria-hidden="true" className="size-4 shrink-0" />
        Diagnostic fee only, not a repair quote.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {services.map((service) => (
          <label
            key={service.id}
            className="group border-line bg-paper hover:border-line-strong has-[:checked]:border-mat has-[:checked]:bg-mat-wash has-[:focus-visible]:outline-ink flex cursor-pointer items-center gap-2 rounded-xl border-2 p-2 shadow-sm transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 min-[380px]:gap-2.5 min-[380px]:p-2.5 sm:gap-3 sm:p-3"
          >
            <input
              type="radio"
              name="service"
              value={service.id}
              checked={value === service.id}
              onChange={() => onChange(service.id)}
              aria-labelledby={`${service.id}-name ${service.id}-fee`}
              aria-describedby={`${service.id}-summary`}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className="group-has-[:checked]:bg-paper/70 flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/5 max-[339px]:hidden min-[380px]:size-11 sm:size-14"
            >
              <ServiceIcon
                serviceId={service.id}
                className="text-ink group-has-[:checked]:text-mat size-5 min-[380px]:size-6 sm:size-7"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span id={`${service.id}-name`} className="sr-only">
                {service.name}
              </span>
              {/* Name and selection circle share a row, so they can never overlap. */}
              <span aria-hidden="true" className="flex items-start gap-1">
                <span className="min-w-0 flex-1 truncate text-base leading-tight font-bold min-[380px]:text-lg">
                  {serviceDeviceLabel(service)}
                </span>
                <span className="border-line-strong group-has-[:checked]:border-mat group-has-[:checked]:bg-mat flex size-5 shrink-0 items-center justify-center rounded-full border-2 sm:size-6">
                  <Check
                    strokeWidth={3}
                    className="text-paper hidden size-3 group-has-[:checked]:block sm:size-3.5"
                  />
                </span>
              </span>
              <PriceTag id={`${service.id}-fee`} fee={formatFee(service.feeInPaise)} />
              <span id={`${service.id}-summary`} className="sr-only">
                {service.summary}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error ? <FieldError id="service-error">{error}</FieldError> : null}
    </fieldset>
  );
}

/** The fee as a yellow shop price tag: pointed left end with a punched hole. */
function PriceTag({ id, fee }: { id: string; fee: string }) {
  return (
    <span className="mt-1.5 inline-flex drop-shadow-[0_1px_2px_rgb(0_0_0/0.22)]">
      <span className="bg-tag-soft tabular flex items-center gap-1 py-0.5 pr-1.5 pl-2.5 text-sm font-extrabold [clip-path:polygon(0.5rem_0,100%_0,100%_100%,0.5rem_100%,0_50%)] min-[380px]:gap-1.5 min-[380px]:pr-2 min-[380px]:pl-3 min-[380px]:text-base sm:text-lg">
        <span aria-hidden="true" className="bg-ink/60 size-1.5 rounded-full" />
        <span id={id}>{fee}</span>
      </span>
    </span>
  );
}

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-signal mt-3 flex items-start gap-2 text-sm font-bold">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
