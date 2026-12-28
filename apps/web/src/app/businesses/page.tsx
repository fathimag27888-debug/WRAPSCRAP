import React from 'react';
import { CorporatePage } from '../../components/CorporatePage';

export default function BusinessesPage() {
  return (
    <CorporatePage
      eyebrow="For Businesses"
      title="Commercial, Office & Bulk Scrap Management"
      summary="Dedicated bulk and recurring collection workflows for offices, retail stores, residential societies, and warehouses."
      sections={[
        { heading: 'Scheduled & Recurring Pickups', body: 'Automate weekly or monthly waste and cardboard pickups with digital weight records.' },
        { heading: 'Traceable Diversion Reports', body: 'Monitor collected kilograms and estimated CO2 diversion per category.' },
      ]}
    />
  );
}
