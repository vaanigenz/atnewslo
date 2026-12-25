import { LegalShell } from "@/components/LegalShell";
export default function GrievancePage() {
  return (
    <LegalShell title="Grievance Redressal (IT Rules, 2021)">
      <p>Pursuant to Part III of the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, readers may submit factual disputes, takedown requests, or ethics complaints to our Resident Grievance Officer:</p>
      <div className="bg-[#FAF9F6] p-4 rounded-xl border border-slate-200 space-y-1">
        {process.env.GRIEVANCE_OFFICER_NAME&&<p><strong>Officer Name:</strong> {process.env.GRIEVANCE_OFFICER_NAME}</p>}
        <p><strong>Email:</strong> grievance@atnewslo.in</p>
        <p><strong>Address:</strong> Markapuram, Markapur District, Andhra Pradesh, India</p>
        <p><strong>Response SLA:</strong> Acknowledgment within 24 hours · Resolution within <strong>15 days</strong>.</p>
      </div>
    </LegalShell>
  );
}
