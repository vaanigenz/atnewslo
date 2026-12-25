import { LegalShell } from "@/components/LegalShell";
export default function EditorialPolicyPage() {
  return (
    <LegalShell title="Editorial & 3-Level Verification Policy">
      <p><strong>ATNewslo</strong> adheres to the Press Council of India Norms of Journalistic Conduct and Part III of the IT Rules, 2021.</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Level 1 — Sub-Editor:</strong> Checks factual clarity, Telugu/English language accuracy, source attribution, and GPS match.</li>
        <li><strong>Level 2 — Senior Editor / Fact-Checker:</strong> Reviews sensitivity flags (Politics, Crime, Legal, Health, Minor/POCSO) and requires documented proof / second source.</li>
        <li><strong>Level 3 — Chief Editor:</strong> Final publishing sign-off and correction/right-of-reply oversight.</li>
      </ul>
      <p>Markapur in the press links to other publishers through Google News. The headlines and dates are supplied by those publishers. These links are separate from our newsroom’s own reporting and review process.</p>
      <p>AI tools assist only with drafting, translation, and safety flagging. Sensitive stories are never auto-published.</p>
    </LegalShell>
  );
}
