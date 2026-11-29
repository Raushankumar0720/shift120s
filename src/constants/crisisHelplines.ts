// src/constants/crisisHelplines.ts
// Verified official and government-recognized 24/7 mental health and crisis support helplines.

export interface HelplineItem {
  id: string;
  country: string;
  countryCode: string;
  organization: string;
  authority: string;
  badge: string;
  phoneNumber?: string;
  textNumber?: string;
  textKeyword?: string;
  websiteUrl: string;
  availableHours: string;
  description: string;
  cost: string;
}

export const CRISIS_HELPLINES: HelplineItem[] = [
  {
    id: 'us-988',
    country: 'United States & Canada',
    countryCode: 'US/CA',
    organization: '988 Suicide & Crisis Lifeline',
    authority: 'Official U.S. SAMHSA / HHS & Government of Canada',
    badge: 'Government Official',
    phoneNumber: '988',
    textNumber: '988',
    websiteUrl: 'https://988lifeline.org',
    availableHours: '24/7/365',
    description: 'Free, confidential support from trained crisis counselors for mental health emergencies, distress, or suicide prevention.',
    cost: 'Free & Confidential',
  },
  {
    id: 'us-textline',
    country: 'United States, UK & Canada',
    countryCode: 'US/UK/CA',
    organization: 'Crisis Text Line',
    authority: 'Nationally Accredited Free Crisis Service',
    badge: 'Confidential Text',
    textNumber: '741741',
    textKeyword: 'HOME',
    websiteUrl: 'https://www.crisistextline.org',
    availableHours: '24/7',
    description: 'Connect with a volunteer crisis counselor via SMS for calm, immediate, non-judgmental support.',
    cost: 'Free',
  },
  {
    id: 'in-tele-manas',
    country: 'India',
    countryCode: 'IN',
    organization: 'Tele-MANAS',
    authority: 'Ministry of Health and Family Welfare, Govt. of India',
    badge: 'Government Official',
    phoneNumber: '14416',
    websiteUrl: 'https://telemanas.mohfw.gov.in',
    availableHours: '24/7 in 20+ Languages',
    description: 'National Tele Mental Health Programme of India providing comprehensive, 24/7 free mental health counseling across states.',
    cost: 'Toll-Free (14416 / 1800-891-4416)',
  },
  {
    id: 'in-kiran',
    country: 'India',
    countryCode: 'IN',
    organization: 'KIRAN Mental Health Helpline',
    authority: 'Ministry of Social Justice & Empowerment, Govt. of India',
    badge: 'Government Official',
    phoneNumber: '18005990019',
    websiteUrl: 'https://disabilityaffairs.gov.in',
    availableHours: '24/7 in 13 Languages',
    description: 'Dedicated national helpline for psychological first-aid, emotional support, and distress management.',
    cost: 'Toll-Free',
  },
  {
    id: 'uk-nhs-111',
    country: 'United Kingdom',
    countryCode: 'UK',
    organization: 'NHS 111 Mental Health Services',
    authority: 'National Health Service (NHS England, Scotland, Wales)',
    badge: 'Government NHS',
    phoneNumber: '111',
    websiteUrl: 'https://www.nhs.uk/service-search/mental-health/find-an-urgent-mental-health-helpline',
    availableHours: '24/7',
    description: 'Direct NHS urgent mental health assessment, psychiatric advice, and crisis routing.',
    cost: 'Free from landline or mobile',
  },
  {
    id: 'uk-samaritans',
    country: 'United Kingdom & Ireland',
    countryCode: 'UK/IE',
    organization: 'Samaritans',
    authority: 'Registered National Mental Health Charity',
    badge: '24/7 Free Call',
    phoneNumber: '116123',
    websiteUrl: 'https://www.samaritans.org',
    availableHours: '24/7/365',
    description: 'Confidential emotional support for anyone experiencing feelings of distress or despair.',
    cost: 'Free to call on 116 123',
  },
  {
    id: 'au-lifeline',
    country: 'Australia',
    countryCode: 'AU',
    organization: 'Lifeline Australia',
    authority: 'National Australian Crisis Service (Govt-Supported)',
    badge: 'National Crisis',
    phoneNumber: '131114',
    textNumber: '0477131114',
    websiteUrl: 'https://www.lifeline.org.au',
    availableHours: '24/7',
    description: 'Short-term support for people overwhelmed, in crisis, or having difficulty coping.',
    cost: 'Free from all mobiles & landlines',
  },
  {
    id: 'global-findahelpline',
    country: 'International / Worldwide',
    countryCode: 'GLOBAL',
    organization: 'Find A Helpline',
    authority: 'ThroughLine & Befrienders Worldwide',
    badge: 'Global Directory (130+ Countries)',
    websiteUrl: 'https://findahelpline.com',
    availableHours: 'Instant lookup anytime',
    description: 'Search vetted, free, confidential crisis hotlines and warm lines by country and city worldwide.',
    cost: 'Free & Anonymous',
  },
];
