import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function TermsPage() {
  return (
    <CorporatePage
      eyebrow="Legal"
      title="Terms and Conditions"
      summary="Platform terms governing household pickups, collector partnerships, B2B recycler procurement, and Razorpay settlements."
      sections={[
        { heading: 'Authoritative Valuation', body: 'Indicative rates shown during booking are estimates. Final settlement is governed by verified physical weights and approved regional pricing rules.' },
        { heading: 'Eligible Materials', body: 'Hazardous, biomedical, or prohibited materials are strictly excluded from doorstep collection.' },
      ]}
    />
  );
}
