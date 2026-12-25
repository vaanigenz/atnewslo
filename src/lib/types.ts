export type Lang = "te" | "en";
export type Scope = "local" | "state" | "national" | "international";
export type SensitivityFlag =
  | "normal"
  | "sensitive_blur"
  | "crime_legal"
  | "politics_election"
  | "health_medical"
  | "pocso_restricted"
  | "unverified_warning";
export type ArticleStatus =
  | "draft"
  | "submitted"
  | "l1_verified"
  | "l2_verified"
  | "published"
  | "rejected"
  | "taken_down";
export type SourceType =
  | "official_govt"
  | "licensed_wire"
  | "local_reporter"
  | "verified_2source"
  | "partner_rss";

export interface Mandal {
  id: string;
  divisionId: "markapuram-div" | "kanigiri-div";
  nameEn: string;
  nameTe: string;
  lat: number;
  lng: number;
}

export interface PincodeEntry {
  placeId?:string;
  pincode: string;
  villageEn: string;
  villageTe: string;
  mandalId: string;
  mandalEn: string;
  mandalTe: string;
  districtEn: string;
}

export interface Article {
  id: string;
  shortCode?: string;
  stateId?: string | null;
  publishedISO?: string;
  reviewNote?: string;
  revision?:string;
  slug: string;
  scope: Scope;
  districtId: string;
  mandalId: string | null;
  mandalNameEn: string;
  mandalNameTe: string;
  category: string;
  tagLabel?: string;
  titleEn: string;
  titleTe: string;
  summaryEn: string;
  summaryTe: string;
  sourceType: SourceType;
  sourceName: string;
  sourceUrl?: string;
  imageUrl: string;
  videoUrl?: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorVerified: boolean;
  sensitivityFlag: SensitivityFlag;
  status: ArticleStatus;
  isBreaking?: boolean;
  views: number;
  likes: number;
  dislikes?: number;
  shares: number;
  commentsCount?: number;
  publishedAt: string;
  l1By?: string;
  l2By?: string;
  l3By?: string;
  safetyTicks?: {
    sourceGrounded: boolean;
    duplicateClear: boolean;
    defamationClear: boolean;
    pocsoClear: boolean;
    gpsVerified: boolean;
  };
}

export interface Banner {
  id: string;
  kind: "ad" | "wish" | "festival" | "opening";
  scope: Scope;
  mandalId: string | null;
  titleEn: string;
  titleTe: string;
  subtitleEn: string;
  subtitleTe: string;
  sponsor: string;
  ctaLabel: string;
  ctaUrl: string;
  accentHex: string;
}

export interface LiveStreamItem {
  id: string;
  titleEn: string;
  titleTe: string;
  venue: string;
  mandalName: string;
  streamType: "youtube" | "hls";
  streamUrl: string;
  isLive: boolean;
  viewers: number;
}

export interface EventItem {
  id: string;
  titleEn: string;
  titleTe: string;
  venue: string;
  mandalName: string;
  dateLabel: string;
  category: string;
  hasLive: boolean;
}

export interface PollItem {
  id: string;
  questionEn: string;
  questionTe: string;
  options: { id: string; labelEn: string; labelTe: string; votes: number }[];
}

export interface JobItem {
  id: string;
  titleEn: string;
  titleTe: string;
  org: string;
  category: "Sales" | "Automobile" | "Medical" | "Pharmacy" | "Govt";
  salary: string;
  qualification: string;
  location: string;
  lastDate: string;
  phone: string;
  postedAgo: string;
  applyUrl: string;
}

export interface ClassifiedItem {
  id: string;
  kind: string;
  title: string;
  price: string;
  mandal: string;
  phone: string;
}

export interface ReelItem {
  id: string;
  titleEn: string;
  titleTe: string;
  duration: string;
  views: string;
  mandalEn: string;
  thumbnail: string;
  accent: string;
}

export interface RasiItem {
  id: string;
  nameEn: string;
  nameTe: string;
  symbol: string;
  luckyColor: string;
  luckyNo: string;
  predictionEn: string;
  predictionTe: string;
}

export interface PanchangamMonth {
  id: string;
  labelEn: string;
  labelTe: string;
  year: number;
  monthIndex: number; // 0-11
  daysInMonth: number;
  startWeekday: number; // 0=Sun
  highlightDay: number;
  tithiEn: string;
  tithiTe: string;
  nakshatramEn: string;
  nakshatramTe: string;
  abhijit: string;
  amrutha: string;
  brahma: string;
  festivals: { day: number; labelEn: string; labelTe: string }[];
}
