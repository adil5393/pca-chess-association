import { useState } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { can, useAuth } from "@/lib/auth";
import type { School } from "@/lib/types";

/** Approve / reject-with-reason controls used on the approvals queue and the school page. */
export function ReviewActions({ school, onDone, compact }: { school: School; onDone: () => void; compact?: boolean }) {
  const { me } = useAuth();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!can(me, "review")) {
    return <p className="font-mono text-label-sm uppercase text-on-surface-variant">View only · approvals need a reviewer or admin</p>;
  }

  async function act(path: "approve" | "reject") {
    setBusy(true);
    try {
      const { data } = await api.post<School>(`/admin/schools/${school.id}/${path}`, path === "reject" ? { reason } : undefined);
      toast.success(path === "approve" ? `${data.name} approved as ${data.code}` : `${data.name} rejected`);
      setRejecting(false);
      setReason("");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {school.status !== "approved" && (
          <button type="button" className="btn-green px-5 py-2" disabled={busy} onClick={() => act("approve")}>Approve school</button>
        )}
        {school.status !== "rejected" && (
          <button type="button" className="btn-danger px-5 py-2" disabled={busy} onClick={() => setRejecting((r) => !r)}>
            {compact ? "Reject" : "Reject with reason"}
          </button>
        )}
      </div>
      {rejecting && (
        <form onSubmit={(e) => { e.preventDefault(); act("reject"); }} className="flex flex-col gap-3 rounded-sm border border-outline-subtle bg-surface-container p-4">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Reason for rejection (emailed to the coordinator)</span>
            <input className="input focus:border-error focus:ring-error" required minLength={3} autoFocus
              placeholder="e.g. Board affiliation number could not be verified" value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-secondary px-4 py-2" onClick={() => setRejecting(false)}>Cancel</button>
            <button className="btn-danger-solid px-4 py-2" disabled={busy}>Confirm rejection</button>
          </div>
        </form>
      )}
    </div>
  );
}
