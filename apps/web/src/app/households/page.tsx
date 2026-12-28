import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function HouseholdsPage() {
  return (
    <CorporatePage
      eyebrow="For Households"
      title="Doorstep Pickups for Homes & Apartments"
      summary="Declutter your home responsibly. Schedule one-time or recurring pickups for daily waste, recyclables, and old electronics."
      sections={[
        { heading: 'Transparent Payouts & Fees', body: 'View indicative rates upfront and approve the final digital weight quote before settlement.' },
        { heading: 'Customer Wallet', body: 'Track collection earnings, promotional credits, and withdrawal requests in one place.' },
      ]}
    />
  );
}
