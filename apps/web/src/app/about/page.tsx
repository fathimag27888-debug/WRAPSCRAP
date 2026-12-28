import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function AboutPage() {
  return (
    <CorporatePage
      eyebrow="About WRAPSCRAP"
      title="Digital Infrastructure for Waste Collection & Circular Recycling"
      summary="WRAPSCRAP connects households, commercial establishments, verified waste collectors, aggregation hubs, and authorized recyclers on one transparent ledger."
      sections={[
        { heading: 'Mission', body: 'Make doorstep waste collection as convenient as quick-commerce while giving recyclers traceable, grade-verified material batches.' },
        { heading: 'Operational Integrity', body: 'Every pickup uses verified partner onboarding, digital weight records, customer approval, and auditable financial settlements.' },
      ]}
    />
  );
}
