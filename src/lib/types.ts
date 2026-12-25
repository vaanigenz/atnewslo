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
  publishedAt: string;
}
