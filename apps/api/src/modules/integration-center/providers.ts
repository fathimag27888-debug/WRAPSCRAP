export type ProviderCategory = 'email' | 'sms' | 'payments' | 'ai' | 'auth';

export type FieldType = 'text' | 'password' | 'number' | 'email' | 'url' | 'select' | 'boolean';

export interface ProviderField {
  key: string;
  label: string;
  type: FieldType;
  secret?: boolean;
  required?: boolean;
  /** Required only when another public field has one of these values. */
  requiredWhen?: { key: string; values: string[] };
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
  help?: string;
  default?: string | number | boolean;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  service: string;
  category: ProviderCategory;
  description: string;
  logo: { initials: string; gradient: string };
  docsUrl?: string;
  /** Set when the provider cannot be used (clearly shown in the admin portal). */
  unavailable?: string;
  supportsTestEmail?: boolean;
  supportsTestSms?: boolean;
  supportsTestPayment?: boolean;
  fields: ProviderField[];
}

export const PROVIDERS: ProviderDefinition[] = [
  {
    id: 'brevo-smtp',
    name: 'Brevo SMTP',
    service: 'smtp',
    category: 'email',
    description: 'Transactional email through the Brevo SMTP relay using Nodemailer.',
    logo: { initials: 'BS', gradient: 'from-sky-500 to-blue-700' },
    docsUrl: 'https://app.brevo.com/settings/keys/smtp',
    supportsTestEmail: true,
    fields: [
      { key: 'host', label: 'SMTP Host', type: 'text', required: true, default: 'smtp-relay.brevo.com', placeholder: 'smtp-relay.brevo.com' },
      { key: 'port', label: 'SMTP Port', type: 'number', required: true, default: 587, placeholder: '587', help: 'Port 587 uses STARTTLS; port 465 uses SSL.' },
      {
        key: 'encryption',
        label: 'Encryption',
        type: 'select',
        required: true,
        default: 'STARTTLS',
        options: [
          { value: 'STARTTLS', label: 'STARTTLS (port 587)' },
          { value: 'SSL', label: 'SSL / TLS (port 465)' },
        ],
      },
      { key: 'username', label: 'SMTP Username', type: 'text', required: true, placeholder: '8xxxxx@smtp-brevo.com', help: 'Brevo SMTP login (not the API key).' },
      { key: 'password', label: 'SMTP Password', type: 'password', secret: true, required: true, placeholder: 'Brevo SMTP key', help: 'Stored encrypted and never returned to the browser.' },
      { key: 'senderName', label: 'Sender Name', type: 'text', required: true, default: 'WRAPSCRAP', placeholder: 'WRAPSCRAP' },
      { key: 'senderEmail', label: 'Sender Email', type: 'email', required: true, placeholder: 'no-reply@wrapscrap.in', help: 'Must be a verified sender in Brevo.' },
      { key: 'replyTo', label: 'Reply-To Email', type: 'email', placeholder: 'support@wrapscrap.in' },
    ],
  },
  {
    id: 'brevo-email',
    name: 'Brevo Transactional Email API',
    service: 'email_api',
    category: 'email',
    description: 'Brevo HTTP email API for templates, booking messages and invoices. Separate from the SMTP key.',
    logo: { initials: 'BE', gradient: 'from-indigo-500 to-violet-700' },
    docsUrl: 'https://app.brevo.com/settings/keys/api',
    supportsTestEmail: true,
    fields: [
      { key: 'apiKey', label: 'Brevo API Key', type: 'password', secret: true, required: true, placeholder: 'xkeysib-…', help: 'Create an API key with email permissions in Brevo.' },
      { key: 'senderEmail', label: 'Verified Sender Email', type: 'email', required: true, placeholder: 'no-reply@wrapscrap.in' },
      { key: 'senderName', label: 'Sender Name', type: 'text', required: true, default: 'WRAPSCRAP', placeholder: 'WRAPSCRAP' },
      { key: 'replyTo', label: 'Reply-To Email', type: 'email', placeholder: 'support@wrapscrap.in' },
    ],
  },
  {
    id: 'brevo-sms',
    name: 'Brevo SMS API',
    service: 'sms',
    category: 'sms',
    description: 'Transactional SMS for OTPs, pickup updates, collector assignment and delivery alerts.',
    logo: { initials: 'SM', gradient: 'from-emerald-500 to-teal-700' },
    docsUrl: 'https://app.brevo.com/settings/keys/api',
    supportsTestSms: true,
    fields: [
      { key: 'apiKey', label: 'Brevo API Key', type: 'password', secret: true, required: true, placeholder: 'xkeysib-…' },
      { key: 'senderName', label: 'SMS Sender Name', type: 'text', required: true, default: 'WRAPSC', placeholder: 'WRAPSC', help: 'Approved 6-character sender ID.' },
      { key: 'defaultCountryCode', label: 'Default Country Code', type: 'text', required: true, default: '+91', placeholder: '+91' },
      { key: 'transactionalEnabled', label: 'Enable transactional SMS', type: 'boolean', default: true },
      { key: 'otpTemplate', label: 'OTP message template', type: 'text', default: 'WRAPSCRAP: {otp} is your verification code. Valid for {minutes} minutes.', placeholder: 'Use {otp} and {minutes}' },
    ],
  },
  {
    id: 'razorpay',
    name: 'Razorpay Payment Gateway',
    service: 'payments',
    category: 'payments',
    description: 'Test mode only. Configure your Razorpay Test Key ID and Test Key Secret for test orders, signature verification and webhooks.',
    logo: { initials: 'RZ', gradient: 'from-blue-600 to-cyan-600' },
    docsUrl: 'https://dashboard.razorpay.com/app/website-app-settings/api-keys',
    supportsTestPayment: true,
    fields: [
      { key: 'testKeyId', label: 'Razorpay Test Key ID', type: 'text', required: true, placeholder: 'rzp_test_xxxxxxxx', help: 'Starts with rzp_test_. Generate it in Razorpay Dashboard → API Keys.' },
      { key: 'testKeySecret', label: 'Razorpay Test Key Secret', type: 'password', secret: true, required: true, help: 'Stored encrypted and never returned to the browser.' },
    ],
  },
  {
    id: 'gemini',
    name: 'Google Gemini — AI Concierge',
    service: 'ai',
    category: 'ai',
    description: 'Google Gemini powers the WRAPSCRAP AI concierge, support assistant replies and complaint classification.',
    logo: { initials: 'GM', gradient: 'from-blue-500 to-violet-600' },
    docsUrl: 'https://aistudio.google.com/app/apikey',
    fields: [
      { key: 'apiKey', label: 'Gemini API Key', type: 'password', secret: true, required: true, placeholder: 'AIza…', help: 'Create a key in Google AI Studio.' },
      { key: 'model', label: 'Gemini Model', type: 'text', required: true, default: 'gemini-2.5-flash', placeholder: 'gemini-2.5-flash', help: 'Default: gemini-2.5-flash. Use any model your key can access.' },
    ],
  },
  {
    id: 'image-enhancement',
    name: 'Image Enhancement Provider',
    service: 'image_enhancement',
    category: 'ai',
    description: 'Provider adapter for scrap photo enhancement. Remini is listed for reference but its public API is discontinued.',
    logo: { initials: 'AI', gradient: 'from-fuchsia-500 to-rose-600' },
    fields: [
      {
        key: 'provider',
        label: 'Provider',
        type: 'select',
        required: true,
        default: 'remini',
        options: [
          { value: 'remini', label: 'Remini (discontinued – unavailable)' },
          { value: 'clipdrop', label: 'Clipdrop Image Upscaling' },
          { value: 'custom', label: 'Custom compatible provider' },
        ],
      },
      { key: 'endpoint', label: 'API Endpoint', type: 'url', requiredWhen: { key: 'provider', values: ['clipdrop', 'custom'] }, placeholder: 'https://api.example.com/v1/enhance' },
      { key: 'apiKey', label: 'API Key', type: 'password', secret: true, requiredWhen: { key: 'provider', values: ['clipdrop', 'custom'] } },
      {
        key: 'authMethod',
        label: 'Authentication Method',
        type: 'select',
        default: 'api-key-header',
        options: [
          { value: 'api-key-header', label: 'API key header (x-api-key)' },
          { value: 'bearer', label: 'Bearer token' },
          { value: 'query', label: 'Query parameter' },
        ],
      },
      { key: 'resultField', label: 'Result URL field', type: 'text', default: 'resultUrl', placeholder: 'resultUrl' },
      { key: 'statusField', label: 'Processing status field', type: 'text', default: 'status', placeholder: 'status' },
    ],
  },
  {
    id: 'auth-otp',
    name: 'Authentication & OTP Services',
    service: 'auth',
    category: 'auth',
    description: 'OTP policy, resend limits, admin MFA and optional Google sign-in. Uses Brevo SMS and Email for delivery.',
    logo: { initials: 'AU', gradient: 'from-amber-500 to-orange-700' },
    fields: [
      { key: 'otpLength', label: 'OTP length', type: 'number', required: true, default: 6, help: '6 is the supported length.' },
      { key: 'otpTtlSeconds', label: 'OTP expiry (seconds)', type: 'number', required: true, default: 300 },
      { key: 'maxAttempts', label: 'Max verify attempts', type: 'number', required: true, default: 5 },
      { key: 'resendCooldownSeconds', label: 'Resend cooldown (seconds)', type: 'number', required: true, default: 30 },
      { key: 'enableEmailOtp', label: 'Allow email OTP', type: 'boolean', default: true },
      { key: 'enableSmsOtp', label: 'Allow SMS OTP', type: 'boolean', default: true },
      { key: 'mfaForAdmin', label: 'Require MFA for admin password login', type: 'boolean', default: false },
      { key: 'allowGoogleAuth', label: 'Enable Google sign-in', type: 'boolean', default: false },
      { key: 'googleClientId', label: 'Google OAuth Client ID', type: 'text', placeholder: 'xxxx.apps.googleusercontent.com' },
    ],
  },
];

export const PROVIDER_IDS = PROVIDERS.map((p) => p.id);

export function findProvider(id: string): ProviderDefinition | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function fieldDefaults(provider: ProviderDefinition): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of provider.fields) {
    if (field.default !== undefined) out[field.key] = field.default;
  }
  return out;
}
