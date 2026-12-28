import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function ContactPage() {
  return (
    <CorporatePage
      eyebrow="Contact"
      title="Connect with WRAPSCRAP Operations"
      summary="For household support, commercial bulk onboarding, or recycler partnerships in Karnataka and beyond."
      sections={[
        { heading: 'Operations Desk', body: 'Email: ops@wrapscrap.in • Service Hours: 07:00 AM – 09:00 PM IST (Asia/Kolkata).' },
        { heading: 'Primary Hub', body: 'Mysuru & Bengaluru Operations, Karnataka, India (+91).' },
      ]}
      ctaLabel="Open Customer Portal"
      ctaHref="/customer"
    />
  );
}
