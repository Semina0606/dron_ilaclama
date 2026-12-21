import {
  getAppointmentStartUtc,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";

export interface AppointmentIcsInput {
  id: string;
  date: string; // YYYY-MM-DD
  timeSlot: AppointmentTimeSlotKey;
  customerName: string;
  serviceType: string;
  estimatedDecare: string;
  fieldName?: string | null;
  location?: string | null;
  companyName?: string;
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n");
}

function formatUtcIcsDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const h = String(date.getUTCHours()).padStart(2, "0");
  const min = String(date.getUTCMinutes()).padStart(2, "0");
  const s = String(date.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${h}${min}${s}Z`;
}

export function buildAppointmentIcs(
  input: AppointmentIcsInput,
  now: Date = new Date(),
): string {
  const slot = TIME_SLOT_CONFIG[input.timeSlot];
  const startUtc = getAppointmentStartUtc(input.date, input.timeSlot);
  const durationHours = Math.max(1, slot.endHour - slot.startHour);
  const endUtc = new Date(startUtc.getTime() + durationHours * 60 * 60 * 1000);

  const company = input.companyName?.trim() || "DROTAR";
  const summary = `${company} — ${input.serviceType} (${input.customerName})`;
  const descriptionParts = [
    `Müşteri: ${input.customerName}`,
    `Hizmet: ${input.serviceType}`,
    `Zaman Dilimi: ${slot.label} (${slot.rangeLabel})`,
    `Tahmini Alan: ${input.estimatedDecare} dönüm`,
  ];
  if (input.fieldName) {
    descriptionParts.push(`Tarla: ${input.fieldName}`);
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DROTAR//Randevu Takvimi//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:appointment-${input.id}@drotar.local`,
    `DTSTAMP:${formatUtcIcsDate(now)}`,
    `DTSTART:${formatUtcIcsDate(startUtc)}`,
    `DTEND:${formatUtcIcsDate(endUtc)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
    ...(input.location ? [`LOCATION:${escapeIcsText(input.location)}`] : []),
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}
