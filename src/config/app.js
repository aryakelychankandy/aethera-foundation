/**
 * Central app configuration.
 * Change BRAND to rename the product everywhere (nav, footer, certificate, page titles).
 */
export const BRAND = {
  name: 'Aethera',
  mark: '®',
  foundation: 'Aethera Foundation',
  tagline: 'Every gift traced. Every life witnessed.',
};

/**
 * DEMO_MODE = true  -> data lives in this browser (localStorage), Zoho Payments and
 *                      the Azure Confidential Ledger / Polygon anchoring are simulated,
 *                      and demo sign-in shortcuts are shown.
 * DEMO_MODE = false -> the service adapters in src/services must be pointed at your
 *                      backend (see README, "Going live").
 */
export const DEMO_MODE = true;

export const PAYMENT_PROVIDER = 'Zoho Payments';
export const MIN_DONATION = 100;
export const MAX_DONATION = 1000000;
export const QUICK_AMOUNTS = [500, 1000, 2500, 5000, 10000];

/** The foundation's standing birthday promise (per the product brief). */
export const BIRTHDAY_PROGRAMME = {
  untilAge: 18,
  kit: ['500g cake', 'A book', 'A gift'],
  estimatedCost: 1500,
};

export const DELIVERY_PARTNERS = [
  'Foundation volunteers',
  'Uniformed services logistics partner',
  'Community partner network',
  'Courier partner',
];

export const MILESTONE_TYPES = {
  birthday: 'Birthday',
  occasion: 'Occasion',
  graduation: 'Graduation',
  achievement: 'Achievement',
  intervention: 'Foundation support',
};

export const DELIVERY_STATUSES = [
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'packed', label: 'Packed' },
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export const UTILIZATION_CATEGORIES = [
  'Education', 'Nutrition', 'Health', 'Celebration kit', 'Sports', 'Water and sanitation', 'Logistics', 'Other',
];
