import { PageHead } from '@/components/ajo';

const previewUrl = (path: string) => `${window.location.origin}/__mockup/preview/${path}`;

export default function DesignComparisonPage() {
  return (
    <>
      <PageHead
        title="Compare the mobile designs"
        subtitle="Open both previews and switch between their Home and Groups screens."
      />
      <div className="ajo-notice ajo-design-comparison-note" role="note">
        Both previews use sample figures and are read-only. They do not change your real groups, payments, or payouts. Your current app screens remain available in the menu.
      </div>
      <div className="ajo-design-comparison-grid">
        <section className="ajo-design-comparison-panel" aria-label="Previous Action-first design">
          <h2>Previous design · Action-first</h2>
          <iframe
            title="Previous Action-first mobile design"
            src={previewUrl('ajo-central-ops/ActionFirst')}
            loading="eager"
          />
        </section>
        <section className="ajo-design-comparison-panel" aria-label="Corrected v5 design">
          <h2>New design · Corrected v5</h2>
          <iframe
            title="Corrected v5 mobile design"
            src={previewUrl('ajo-central-blue-white-v5-fixed/V5Fixed')}
            loading="eager"
          />
        </section>
      </div>
    </>
  );
}
