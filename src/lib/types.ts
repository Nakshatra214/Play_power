export interface Host {
  id: string;
  name: string;
  avatarUrl: string;
  bio: string;
  isSuperhost: boolean;
  yearsHosting?: number;
  rating?: number;
  reviewsCount?: number;
}

export interface Photo {
  id: string;
  storagePath: string;
  roomLabel: string;
  caption: string;
  displayOrder: number;
  isHero: boolean;
}

export interface Amenity {
  id: string;
  key: string;
  label: string;
  category: string;
  iconKey: string;
}

export interface Review {
  id: string;
  authorName: string;
  authorAvatarUrl: string;
  authorLocation?: string;
  rating: number;
  date: string;
  comment: string;
}

export interface Listing {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  propertyType: string;
  addressLine: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  pricePerNight: number;
  cleaningFee: number;
  serviceFee: number;
  currency: string;
  rating: number;
  reviewsCount: number;
  host: Host;
  photos: Photo[];
  amenities: Amenity[];
  reviews: Review[];
}

export interface BookingGuestCounts {
  adults: number;
  children: number;
  infants: number;
  pets: number;
}

export interface BookingDraft {
  listingId: string;
  checkIn: Date | null;
  checkOut: Date | null;
  guests: BookingGuestCounts;
  totalNights: number;
  nightlyTotal: number;
  cleaningFee: number;
  serviceFee: number;
  totalPrice: number;
}

export interface ListingSearchResult {
  id: string;
  title: string;
  subtitle: string;
  propertyType: string;
  city: string;
  state: string;
  country: string;
  guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  pricePerNight: number;
  currency: string;
  rating: number;
  reviewsCount: number;
  heroPhotoUrl: string;
  photos: string[];
  amenityKeys: string[];
  createdAt: string;
}

export interface SearchPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SearchResponse {
  data: ListingSearchResult[];
  pagination: SearchPaginationMeta;
}

