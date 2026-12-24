import { LegalShell } from "@/components/LegalShell";
export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy (DPDP Act 2023)">
      <p><strong>ATNewslo</strong> respects your privacy under India&apos;s Digital Personal Data Protection (DPDP) Act, 2023. *(Draft template — have a qualified lawyer review before public scale.)*</p>
      <p><strong>Guest Reading:</strong> You may browse news without creating an account. Language, dark mode, bookmarks, and mandal preferences are stored locally on your device.</p>
      <p><strong>Reporters & Contributors:</strong> When registering as a Citizen Reporter, we collect name, phone/email, assigned mandal, verification ID document (stored privately with restricted access), GPS pin attached to submitted stories, and UPI details solely for verification and payouts.</p>
      <p><strong>Your Rights:</strong> You may request access, correction, or complete deletion of your personal data at any time via <code>/delete-account</code> or by writing to <code>grievance@atnewslo.in</code>.</p>
    </LegalShell>
  );
}
