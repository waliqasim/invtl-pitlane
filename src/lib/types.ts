export type EventRow = {
  id: string;
  title: string;
  description: string | null;
  event_date: string; // ISO date
  event_time: string | null;
  location: string | null;
  image_url: string | null;
  event_status: "upcoming" | "past";
  sort_order: number;
  is_published: boolean;
  created_at: string;
};

export type GalleryItem = {
  id: string;
  image_url: string;
  caption: string | null;
  source_url: string | null;
  sort_order: number;
  created_at: string;
};

export type SiteLink = {
  id: string;
  label: string;
  url: string;
  sort_order: number;
};

export type VehicleSubmission = {
  id: string;
  event_id: string;
  owner_name: string;
  email: string;
  phone: string | null;
  instagram: string | null;
  vehicle_year: string | null;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_notes: string | null;
  photo_url: string | null;
  status: "pending" | "accepted" | "declined";
  created_at: string;
};

export type SponsorshipApplication = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  package_interest: string | null;
  message: string | null;
  status: string;
  created_at: string;
};

export type PageSeo = {
  page_key: string;
  title: string;
  description: string;
  og_image_url: string | null;
  updated_at: string;
};

export type HeroImage = {
  id: string;
  image_url: string;
  sort_order: number;
  created_at: string;
};

export type Page = {
  id: string;
  slug: string;
  title: string;
  content: string;
  seo_title: string | null;
  seo_description: string | null;
  show_in_header: boolean;
  show_in_footer: boolean;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

export type AdminUser = {
  id: string;
  email: string;
  protected: boolean;
  created_at: string;
};

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  bio: string | null;
  photo_url: string | null;
  sort_order: number;
  created_at: string;
};

export type SiteSettings = {
  hero_title: string;
  hero_subtitle: string;
  hero_image_url: string | null;
  about_text: string;
  sponsorship_intro: string;
};
