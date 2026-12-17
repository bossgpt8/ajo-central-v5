import { ArrowLeft, Columns2, ExternalLink } from 'lucide-react';
import { Link } from 'wouter';

const previewUrl = `${window.location.origin}/__mockup/preview/ajo-central-blue-white-v5-fixed/V5Fixed`;

export default function DesignV5PreviewPage() {
  return (
    <main className="ajo-v5-preview-shell">
      <header className="ajo-v5-preview-toolbar">
        <div>
          <div className="ajo-v5-preview-title">Corrected v5 design</div>
          <div className="ajo-v5-preview-note">Visual test only · sample figures · changes are not saved</div>
        </div>
        <nav className="ajo-v5-preview-actions" aria-label="Design preview options">
          <Link href="/dashboard-original" className="ajo-btn secondary" data-testid="link-previous-design">
            <ArrowLeft size={16} />Previous app
          </Link>
          <Link href="/design-comparison" className="ajo-btn" data-testid="link-compare-designs">
            <Columns2 size={16} />Compare designs
          </Link>
          <a className="ajo-btn secondary" href={previewUrl} target="_blank" rel="noreferrer" data-testid="link-open-v5-preview">
            <ExternalLink size={16} />Open preview
          </a>
        </nav>
      </header>
      <iframe className="ajo-v5-preview-frame" title="Corrected v5 mobile design preview" src={previewUrl} />
    </main>
  );
}
