export const GOOGLE_LISTING_URL = "https://maps.app.goo.gl/YWThgDPBMUsTQNVD8";

export interface GoogleReview {
  author: string;
  text: string;
  date?: string;
}

// Owner pastes the exact review text, author and date here. Do not paraphrase.
export const GOOGLE_REVIEWS: GoogleReview[] = [];
