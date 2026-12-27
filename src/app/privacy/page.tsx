import { LegalShell } from "@/components/LegalShell";

export default function PrivacyPage() {
  return (
    <LegalShell title="గోప్యత · AT@NewsLo Privacy Notice">
      <p>
        ఖాతా లేకుండా వార్తలు చదవవచ్చు. భాష, బుక్‌మార్క్‌లు మీ పరికరంలో ఉంటాయి. ఈ గోప్యతా నోటీసు భారత{" "}
        <strong>DPDP చట్టం 2023 / DPDP నియమాలు 2025</strong> (మే 2027 నాటికి దశలవారీగా అమలు అయ్యే నియమాలు)
        ఆధారంగా రూపొందించబడింది.
      </p>

      <h2>1. Data We Collect &amp; Why (Notice · Rule 3)</h2>
      <p>
        <strong>Guest reading.</strong> You do not need an account to read news. Language, dark mode, reading
        streak, translation cache and bookmarks stay on your device (<code>localStorage</code>). Clear app or
        site storage anytime to erase them. Standard network metadata (IP address, request route) reaches our
        servers to deliver pages, prevent abuse and enforce rate limits.
      </p>
      <p>
        <strong>Optional accounts &amp; citizen submissions.</strong> Creating an account collects your{" "}
        <strong>name, email and password</strong> (handled via Supabase Auth) to sign you in and manage your
        preferences. Applying as a <strong>Verified Reporter</strong> additionally collects your{" "}
        <strong>Reporter ID / Press Card reference, organisation, mandal and mobile number</strong> solely for
        newsroom verification and editorial attribution.
      </p>
      <p>
        <strong>Support, ads &amp; alerts.</strong> Grievance/support tickets store your email and message for
        follow-up. Ad booking requests store business/contact details and phone number to process enquiries.
        Opting into browser alerts stores a push endpoint, keys and selected mandal — turn alerts off anytime
        to withdraw consent.
      </p>

      <h2>2. Service Providers &amp; Cross-Border Processing (Rule 15)</h2>
      <p>
        We use <strong>Vercel</strong> (web hosting), <strong>Supabase</strong> (authentication &amp;
        database), <strong>Cloudflare R2</strong> (optional media storage), and <strong>Google Gemini</strong>{" "}
        (translation/editorial drafting of story text only — never passwords or private IDs). Some providers may
        process data outside India, subject to applicable Central Government restrictions and provider security
        terms. External news publishers and sharing apps operate under their own privacy policies.
      </p>

      <h2>3. Retention &amp; Erasure Schedule (Rule 8 &amp; Rule 6(1)(e))</h2>
      <p>We do not keep personal data indefinitely — nor do we purge legally required security logs early:</p>
      <ul>
        <li>
          <strong>Device preferences &amp; bookmarks:</strong> Kept only on your device until you clear storage.
        </li>
        <li>
          <strong>Accounts &amp; reporter verification records:</strong> Kept while the account is active, then
          erased upon verified deletion request unless law requires longer retention.
        </li>
        <li>
          <strong>Support &amp; grievance tickets:</strong> Retained until resolved and for follow-up/audit
          records required by law.
        </li>
        <li>
          <strong>Security, traffic &amp; processing logs:</strong> Retained for <strong>at least 1 year</strong>{" "}
          (where applicable under DPDP Rules 6(1)(e) and 8(3)) for security and legal purposes, then erased
          unless another law requires longer.
        </li>
        <li>
          <strong>Published journalism:</strong> Public interest news stories may remain in the editorial
          archive.
        </li>
      </ul>

      <h2>4. Children&apos;s Data — 18+ Only (Rule 10)</h2>
      <p>
        Account registration and Reporter applications are restricted to adults aged <strong>18 or older</strong>.
        We do not knowingly create accounts for children or run behavioural monitoring or targeted ads aimed at
        minors. We also enforce strict editorial protection against identifying minors (<code>pocso_restricted</code>).
      </p>

      <h2>5. Your Rights &amp; Grievance Redressal (Rules 9 &amp; 14)</h2>
      <p>
        Under India&apos;s DPDP framework, you may request: <strong>access</strong> to your personal data and
        sharing summary (Sec. 11), <strong>correction</strong> of inaccurate details (Sec. 12),{" "}
        <strong>erasure</strong> (Sec. 12), <strong>withdrawal of consent</strong> (Sec. 6), or record a{" "}
        <strong>nominee</strong> to exercise your rights if you are unable to do so (Sec. 14).
      </p>
      <p>
        <strong>Response timeline (published SLA):</strong> We acknowledge privacy requests and grievances via{" "}
        <a className="underline" href="/grievance">
          Reader Support
        </a>{" "}
        within <strong>48 hours</strong> and aim to resolve them within <strong>30 days</strong> (strictly
        within the 90-day statutory cap under Rule 14(3)). We verify account ownership before disclosing or
        deleting private records.
      </p>
      <p>
        <em>
          Note: Most operational DPDP Rules 2025 duties are scheduled to commence in May 2027 (phased
          commencement). This notice is informational and not legal advice.
        </em>
      </p>

      <p>
        <a className="underline" href="/grievance">
          సహాయం / ఫిర్యాదులు · Privacy contact &amp; rights request
        </a>{" "}
        ·{" "}
        <a className="underline" href="/delete-account">
          ఖాతా తొలగింపు · Request account deletion
        </a>{" "}
        ·{" "}
        <a className="underline" href="/terms">
          నిబంధనలు · Terms
        </a>
      </p>
    </LegalShell>
  );
}
