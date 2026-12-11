export type FcnUnit = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  objectives: string[];
  coordinator_name: string | null;
  meeting_schedule: string | null;
  status: string;
};

export type LeadershipEntry = {
  id: string;
  academic_session: string;
  office_title: string;
  full_name: string;
  level_or_status: string | null;
  bio: string | null;
  is_current: boolean;
};

export type ExcoPermissionKey =
  | 'view_reports'
  | 'upload_reports'
  | 'edit_reports'
  | 'approve_submissions'
  | 'manage_members'
  | 'manage_announcements'
  | 'manage_financial_documents'
  | 'manage_executive_accounts'
  | 'manage_units'
  | 'manage_archives'
  | 'manage_backups';

export const EXCO_PERMISSION_LABELS: { key: ExcoPermissionKey; label: string; description: string }[] = [
  { key: 'view_reports', label: 'View reports', description: 'Read executive, unit, and session archive reports' },
  { key: 'upload_reports', label: 'Upload reports', description: 'Submit reports and official documents for your office' },
  { key: 'edit_reports', label: 'Edit reports', description: 'Revise submitted reports and archive metadata' },
  { key: 'approve_submissions', label: 'Approve submissions', description: 'Verify and approve incoming EXCO and unit reports' },
  { key: 'manage_members', label: 'Manage members', description: 'Review member profiles, statuses, and nursing levels' },
  { key: 'manage_announcements', label: 'Manage announcements', description: 'Publish, edit, and remove announcements and events' },
  { key: 'manage_financial_documents', label: 'Manage financial documents', description: 'Access and upload financial statements and records' },
  { key: 'manage_executive_accounts', label: 'Manage executive accounts', description: 'Approve EXCOs, assign permissions, and reset passwords' },
  { key: 'manage_units', label: 'Manage units', description: 'Create or update fellowship units, coordinators, and activities' },
  { key: 'manage_archives', label: 'Manage archives & handover', description: 'Organize academic session folders and handover records' },
  { key: 'manage_backups', label: 'Manage data backups', description: 'Export institutional records and verify backup snapshots' },
];

export const EXCO_OFFICES = [
  'President',
  'Vice President',
  'General Secretary',
  'Assistant General Secretary',
  'Financial Secretary',
  'Treasurer',
  'Public Relations Officer',
  'Prayer Coordinator',
  'Evangelism Coordinator',
  'Academics Coordinator',
  'Holistic Voices Coordinator',
  'Other Unit Coordinator / Officer',
] as const;

export const REPORT_TYPES = [
  { value: 'executive_report', label: 'Executive report' },
  { value: 'unit_report', label: 'Unit report' },
  { value: 'financial_report', label: 'Financial report' },
  { value: 'meeting_minutes', label: 'Meeting minutes' },
  { value: 'official_document', label: 'Official document' },
  { value: 'handover_record', label: 'Handover record' },
] as const;

export const DEFAULT_SESSIONS = ['2026/2027', '2025/2026', '2024/2025', '2023/2024'];

export const DEFAULT_UNITS: FcnUnit[] = [
  {
    id: 'unit-evangelism',
    slug: 'evangelism',
    name: 'Evangelism Unit',
    tagline: 'Reaching campuses, wards, and communities with the Gospel',
    description:
      'Coordinates hospital outreaches, campus evangelism, rural medical-spiritual missions, and follow-up discipleship for students and patients.',
    objectives: [
      'Organize hospital and campus evangelism outreaches',
      'Follow up and disciple new believers into fellowship life',
      'Coordinate mission and rural health outreach trips',
    ],
    coordinator_name: 'Evangelism Coordinator',
    meeting_schedule: 'Wednesdays · 4:00 PM',
    status: 'active',
  },
  {
    id: 'unit-prayer',
    slug: 'prayer',
    name: 'Prayer Unit',
    tagline: 'Standing in the gap for nursing students, patients, and the nation',
    description:
      'Leads fellowship intercession, weekly prayer watches, fasting chains, and prayer support during academic examinations and clinical postings.',
    objectives: [
      'Coordinate weekly fellowship prayer meetings',
      'Maintain intercessory chains during exams and clinicals',
      'Support members through spiritual counsel and prayer',
    ],
    coordinator_name: 'Prayer Coordinator',
    meeting_schedule: 'Fridays · 5:00 PM',
    status: 'active',
  },
  {
    id: 'unit-holistic-voices',
    slug: 'holistic-voices',
    name: 'Holistic Voices Unit',
    tagline: 'Worship, choral ministry, and creative spiritual expression',
    description:
      'Ministers through praise, worship, hymns, and special choral ministrations during weekly fellowships, retreats, conferences, and sendforths.',
    objectives: [
      'Lead spirit-filled worship at fellowship gatherings',
      'Train members in choral harmony and ministry',
      'Coordinate special ministrations for retreats and sendforths',
    ],
    coordinator_name: 'Holistic Voices Coordinator',
    meeting_schedule: 'Saturdays · 4:00 PM',
    status: 'active',
  },
  {
    id: 'unit-academics',
    slug: 'academics',
    name: 'Academics Unit',
    tagline: 'Excellence in nursing scholarship, tutorials, and CBT preparation',
    description:
      'Supports nursing students from 100 to 500 Level with organized tutorials, lecture resources, clinical guidance, and untimed CBT revision.',
    objectives: [
      'Organize level-based tutorials and clinical orientation',
      'Curate lecture notes, past questions, and study guides',
      'Mentor junior nursing students toward academic excellence',
    ],
    coordinator_name: 'Academics Coordinator',
    meeting_schedule: 'Tuesdays · 4:30 PM',
    status: 'active',
  },
];

export const UNIT_IMAGE_MAP: Record<string, string> = {
  evangelism: '/images/unit-evangelism.jpg',
  prayer: '/images/unit-prayer.jpg',
  'holistic-voices': '/images/unit-holistic-voices.jpg',
  academics: '/images/unit-academics.jpg',
};

export function getUnitImage(slug: string): string {
  return UNIT_IMAGE_MAP[slug] ?? '/images/hero-fellowship.jpg';
}

export const DEFAULT_INSTITUTIONAL_CONTENT = {
  vision:
    'To raise Christ-centred nursing professionals at the University of Maiduguri who combine spiritual integrity, clinical competence, and compassionate service across generations.',
  mission:
    'To nurture nursing students in the Word of God, prayer, academic excellence, ethical practice, and holistic healthcare ministry—while preserving fellowship unity and institutional memory.',
  history:
    'The Fellowship of Christian Nurses (FCN), University of Maiduguri Chapter, serves as a spiritual family and professional support network for Christian nursing students across 100 to 500 Level and alumni. Across successive leadership transitions, FCN UNIMAID has championed campus fellowship, hospital outreach, academic mentoring, and faithful stewardship.',
  aims: [
    'Promote spiritual growth, Bible study, and prayer life among nursing students.',
    'Encourage academic diligence and ethical excellence in nursing education and clinical care.',
    'Reach patients, hospital communities, and campuses with the love and Gospel of Christ.',
    'Foster unity among current students, units, executives, and graduated alumni.',
    'Preserve institutional records, reports, finances, and history across changing administrations.',
  ],
  coreValues: [
    { title: 'Faith in Christ', detail: 'Rooted in Scripture, prayer, and Christ-like character in every ward and lecture hall.' },
    { title: 'Compassionate Care', detail: 'Holistic nursing ministry addressing physical, emotional, and spiritual needs.' },
    { title: 'Academic Excellence', detail: 'Diligence in study, peer mentorship, and disciplined clinical preparation.' },
    { title: 'Accountable Stewardship', detail: 'Transparent administration, verifiable reporting, and preserved institutional archives.' },
  ],
  constitutionArticles: [
    {
      article: 'Article I · Name & Identity',
      summary: 'The fellowship shall be known as the Fellowship of Christian Nurses (FCN), University of Maiduguri Chapter, operating as a non-denominational Christian nursing student fellowship.',
    },
    {
      article: 'Article II · Membership & Alumni',
      summary: 'Membership is open to Christian students in the Department of Nursing Science (100–500 Level). Graduated members transition to the FCN Alumni Platform.',
    },
    {
      article: 'Article III · Units & Departments',
      summary: 'Fellowship ministry operates through coordinated units including Evangelism, Prayer, Holistic Voices, and Academics, accountable to the Executive Council.',
    },
    {
      article: 'Article IV · Executive Council & Accountability',
      summary: 'Elected executives hold office for one academic session and are required to submit semester reports, financial records, meeting minutes, and formal handover documents.',
    },
    {
      article: 'Article V · Institutional Records & Handover',
      summary: 'All fellowship reports, financial records, minutes, and media belong permanently to FCN UNIMAID and must be archived by academic session and semester for incoming administrations.',
    },
  ],
};

export const DEFAULT_LEADERSHIP: LeadershipEntry[] = [
  { id: 'l-1', academic_session: '2026/2027', office_title: 'President', full_name: 'Office of the President', level_or_status: '500 Level', bio: 'Provides spiritual and administrative oversight for the chapter.', is_current: true },
  { id: 'l-2', academic_session: '2026/2027', office_title: 'Vice President', full_name: 'Office of the Vice President', level_or_status: '400 Level', bio: 'Supports executive coordination and welfare across levels.', is_current: true },
  { id: 'l-3', academic_session: '2026/2027', office_title: 'General Secretary', full_name: 'Office of the General Secretary', level_or_status: '400 Level', bio: 'Maintains minutes, correspondence, and institutional archives.', is_current: true },
  { id: 'l-4', academic_session: '2026/2027', office_title: 'Financial Secretary & Treasurer', full_name: 'Finance Stewardship Office', level_or_status: 'EXCO', bio: 'Manages fellowship budgets, dues, and financial statements.', is_current: true },
];
