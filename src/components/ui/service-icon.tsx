import { Laptop, Smartphone } from "lucide-react";

const isLaptop = (serviceId: string) => serviceId.startsWith("laptop");

/** Decorative device icon for a service: laptop for the laptop diagnosis, phone otherwise. */
export function ServiceIcon({ serviceId, className }: { serviceId: string; className?: string }) {
  const Icon = isLaptop(serviceId) ? Laptop : Smartphone;
  return <Icon aria-hidden="true" className={className} />;
}

/**
 * Short visible device name for the compact device picker ("Phone", "Laptop").
 * Unknown services fall back to their full name. Screen readers still get the
 * full service name.
 */
export function serviceDeviceLabel(service: { id: string; name: string }): string {
  if (service.id.startsWith("phone")) return "Phone";
  if (isLaptop(service.id)) return "Laptop";
  return service.name;
}
