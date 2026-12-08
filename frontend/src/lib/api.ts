import axios, { AxiosError } from "axios";

export const api = axios.create({ baseURL: "/api", withCredentials: true });

type Detail = { loc?: (string | number)[]; msg?: string };

/** Turns FastAPI's error shapes (string or 422 list) into one readable line. */
export function errorMessage(err: unknown): string {
  const e = err as AxiosError<{ detail?: unknown }>;
  const detail = e.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0] as Detail;
    const field = errorField(err);
    const msg = (first.msg || "Invalid value").replace(/^Value error, /, "");
    return field ? `${field.replace(/_/g, " ")}: ${msg}` : msg;
  }
  return e.message || "Something went wrong";
}

/** The field name of the first validation error, if any. */
export function errorField(err: unknown): string | null {
  const detail = (err as AxiosError<{ detail?: unknown }>).response?.data?.detail;
  if (!Array.isArray(detail) || !detail.length) return null;
  const loc = (detail[0] as Detail).loc;
  const last = loc?.[loc.length - 1];
  return typeof last === "string" ? last : null;
}
