import { useEffect, useState } from "react";
import { api } from "./api";
import type { Meta } from "./types";

let cached: Meta | null = null;
let pending: Promise<Meta> | null = null;

export function useMeta(): Meta | null {
  const [meta, setMeta] = useState<Meta | null>(cached);
  useEffect(() => {
    if (cached) return;
    pending ??= api.get<Meta>("/meta").then((r) => (cached = r.data));
    pending.then(setMeta);
  }, []);
  return meta;
}
