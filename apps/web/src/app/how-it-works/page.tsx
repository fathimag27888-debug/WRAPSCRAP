import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function HowItWorksPage() {
  return (
    <CorporatePage
      eyebrow="Workflow"
      title="How WRAPSCRAP Works"
      summary="From doorstep booking to verified weighing, Razorpay settlement, and B2B recycler procurement."
      sections={[
        { heading: '1. Select & Book', body: 'Choose waste, garbage, recycling, or scrap items, enter approximate quantities, and pick an Instant or Scheduled slot.' },
        { heading: '2. Smart Dispatch', body: 'Our dispatch engine assigns the nearest verified, online collection partner in your service zone.' },
        { heading: '3. Digital Weighing', body: 'The collector inspects and weighs each material at your doorstep. The backend calculates the authoritative valuation.' },
        { heading: '4. Settlement & Recycling', body: 'Approve the quote to receive instant wallet credit or pay collection fees via Razorpay. Verified materials enter traceable recycler batches.' },
      ]}
    />
  );
}
