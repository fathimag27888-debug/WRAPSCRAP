import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function FaqPage() {
  return (
    <CorporatePage
      eyebrow="FAQ"
      title="Frequently Asked Questions"
      summary="Common questions about booking pickups, digital weighing, Razorpay payments, and scrap payouts."
      sections={[
        { heading: 'How is final scrap value decided?', body: 'The collector weighs each material at your doorstep. The backend computes the final valuation using approved city rates, and you approve it before settlement.' },
        { heading: 'How do I pay for waste & garbage collection?', body: 'Add Waste & Garbage items to your cart and pay the applicable collection/disposal fee securely via Razorpay.' },
        { heading: 'Where do my scrap earnings go?', body: 'Approved scrap payouts are credited directly to your WRAPSCRAP Wallet, where you can view your ledger or request withdrawals.' },
        { heading: 'Can unverified collectors accept jobs?', body: 'No. Every collector must complete KYC onboarding and receive Admin approval before accepting production pickups.' },
      ]}
    />
  );
}
