import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function PrivacyPage() {
  return (
    <CorporatePage
      eyebrow="Legal"
      title="Privacy Policy"
      summary="How WRAPSCRAP protects customer addresses, collector identity documents, and financial transaction records."
      sections={[
        { heading: 'Data Minimization', body: 'Full identity document images are not exposed publicly. Only the last 4 digits of verification IDs are displayed for operational review.' },
        { heading: 'Payment Security', body: 'WRAPSCRAP never stores raw card details. All card/UPI payments are processed via Razorpay with server-side HMAC signature verification.' },
      ]}
    />
  );
}
