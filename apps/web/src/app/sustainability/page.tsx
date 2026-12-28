import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function SustainabilityPage() {
  return (
    <CorporatePage
      eyebrow="Sustainability"
      title="Measurable Waste Diversion & Circular Impact"
      summary="WRAPSCRAP calculates estimated CO2 diversion using documented, configurable per-kilogram conversion factors across paper, plastic, metals, e-waste, and glass."
      sections={[
        { heading: 'Documented Conversion Factors', body: 'All sustainability metrics in customer dashboards are computed strictly from verified pickup weights and configurable material factors.' },
        { heading: 'Landfill Diversion', body: 'Segregated collection keeps high-value recyclables out of mixed landfills and channels e-waste to authorized recyclers.' },
      ]}
    />
  );
}
