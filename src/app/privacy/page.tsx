import { LegalShell } from "@/components/LegalShell";

export default function PrivacyPage() {
  return (
    <LegalShell title="గోప్యత · AT@NewsLo privacy policy">
      <p>
        ఖాతా లేకుండా వార్తలు చదవవచ్చు. భాష, బుక్‌మార్క్‌లు మీ పరికరంలో ఉంటాయి. గోప్యతకు సంబంధించిన ప్రశ్నలకు
        కింద ఉన్న సహాయ లింక్ వాడండి.
      </p>
      <p>
        <strong>Reading news.</strong> You can read as a guest. Language, preferences and bookmarks are stored
        on this device. Clear app or site storage to remove them. Edition, mandal, search and article requests
        reach our servers to load content. We count views, shares and reactions. We use network information
        such as IP addresses for delivery, abuse prevention and rate limits.
      </p>
      <p>
        <strong>Optional features.</strong> Signing in uses your email and account identifiers. Submitted
        stories, names, locations and media may be published after review. Reports and support requests
        include the details you submit and any reply address. On supported browsers, opting into alerts stores
        a subscription endpoint, keys and selected mandal. Turn alerts off to unsubscribe.
      </p>
      <p>
        <strong>Service providers.</strong> Vercel hosts the reader, Supabase processes accounts and database
        records, and Cloudflare may store media. Google Gemini may process story content for translation or
        editing. External publishers, image hosts and sharing services receive requests under their own
        privacy policies.
      </p>
      <p>
        <strong>Retention and choices.</strong> We retain account and support records for account
        administration, follow-up and legal obligations. Published reporting may remain in the archive. Use
        the links below to request access, correction or deletion. We verify account ownership before deleting
        private records.
      </p>
      <p>
        <a className="underline" href="/grievance">
          సహాయం · Contact AT@NewsLo
        </a>{" "}
        ·{" "}
        <a className="underline" href="/delete-account">
          ఖాతా తొలగింపు · Request deletion
        </a>
      </p>
    </LegalShell>
  );
}
