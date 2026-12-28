import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function BecomeCollectorPage() {
  return (
    <CorporatePage
      eyebrow="Partner With Us"
      title="Become a Verified WRAPSCRAP Collection Partner"
      summary="Receive real-time nearby pickup requests, transparent per-job earnings, and structured digital workflows."
      sections={[
        { heading: 'Simple KYC Onboarding', body: 'Submit your vehicle details, identity document last 4 digits, and service zone for admin verification.' },
        { heading: 'Real-Time Dispatch & Earnings', body: 'Toggle availability online, navigate to pickups, record verified weights, and track daily/monthly settlements.' },
      ]}
      ctaLabel="Open Collector Portal"
      ctaHref="/collector"
    />
  );
}
