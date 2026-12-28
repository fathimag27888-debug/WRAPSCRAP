import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function BecomeRecyclerPage() {
  return (
    <CorporatePage
      eyebrow="B2B Marketplace"
      title="Source Verified Recyclable Inventory Directly"
      summary="Authorized recyclers can browse grade-classified batches from aggregation hubs, negotiate offers, and place atomic purchase orders."
      sections={[
        { heading: 'Quality & Weight Traceability', body: 'Every batch references its source collection records, verified weights, and material grade.' },
        { heading: 'Atomic Stock Reservation', body: 'Inventory updates atomically upon purchase order confirmation to prevent overselling.' },
      ]}
      ctaLabel="Open Recycler Marketplace"
      ctaHref="/recycler"
    />
  );
}
