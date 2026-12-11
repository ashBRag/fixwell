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
      {error ? <FieldError id="service-error">{error}</FieldError> : null}
      <div className="grid grid-cols-2 gap-3">
        {services.map((service) => (
          <label
            key={service.id}
            className="group border-line bg-paper hover:border-line-strong has-[:checked]:border-mat has-[:checked]:bg-mat-wash has-[:focus-visible]:outline-ink flex cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 sm:px-4"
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
            <ServiceIcon serviceId={service.id} className="text-ink size-5 shrink-0 sm:size-6" />
            <span className="min-w-0 flex-1">
              <span id={`${service.id}-name`} className="sr-only">
                {service.name}
              </span>
              <span aria-hidden="true" className="block text-lg leading-tight font-bold">
                {serviceDeviceLabel(service)}
              </span>
              <span className="text-muted tabular block text-xs whitespace-nowrap sm:text-sm">
                <span id={`${service.id}-fee`}>{formatFee(service.feeInPaise)}</span>
                {" · "}
                {service.durationMinutes} min
              </span>
              <span id={`${service.id}-summary`} className="sr-only">
                {service.summary}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="border-line-strong group-has-[:checked]:border-mat group-has-[:checked]:bg-mat flex size-5 shrink-0 items-center justify-center rounded-full border-2 sm:size-6"
            >
              <Check
                strokeWidth={3}
                className="text-paper hidden size-3 group-has-[:checked]:block sm:size-3.5"
              />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-signal mb-3 flex items-start gap-2 text-sm font-bold">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
