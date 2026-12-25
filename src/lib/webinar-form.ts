import { profileOptions } from "@/data/webinar";
import { startsLikeFormula } from "@/lib/safe-values";

export type WebinarField = "name" | "phone" | "email" | "profile";
export type WebinarForm = Record<WebinarField, string>;

export function webinarFieldError(field: WebinarField, value: string): string {
  if (field === "name") {
    const name = value.trim();
    return name.length < 2 || name.length > 100 || startsLikeFormula(name)
      ? "Please enter a valid name (at least 2 characters)." : "";
  }
  if (field === "phone") return value.replace(/\D/g, "").length === 10 ? "" : "Please enter a 10-digit WhatsApp number.";
  if (field === "email") {
    const email = value.trim();
    return email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : "Please enter a valid email address.";
  }
  return profileOptions.some(option => option === value) ? "" : "Please choose the option that best describes you.";
}

export function webinarFormErrors(form: WebinarForm): Record<WebinarField, string> {
  return { name: webinarFieldError("name", form.name), phone: webinarFieldError("phone", form.phone), email: webinarFieldError("email", form.email), profile: webinarFieldError("profile", form.profile) };
}