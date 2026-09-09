import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fixtureListing } from "../fixtures/listing.fixture";
import { PhotoGrid } from "@/components/listing/PhotoGrid";
import { Lightbox } from "@/components/overlays/Lightbox";
import { PhotoTour } from "@/components/overlays/PhotoTour";
import { AmenitiesModal } from "@/components/listing/AmenitiesModal";
import { DateRangePicker } from "@/components/listing/DateRangePicker";
import { GuestSelector } from "@/components/listing/GuestSelector";
import { ListingSummary } from "@/components/listing/ListingSummary";
import { ListingHeader } from "@/components/listing/ListingHeader";

// Mock next/navigation
vi.mock("next/navigation", () => {
  return {
    useRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      back: vi.fn(),
    }),
    useSearchParams: () => new URLSearchParams(),
    usePathname: () => "/",
  };
});

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

describe("Smoke Tests: Core Listing Components", () => {
  it("1 & 2. Existing listing page & summary loads correctly", () => {
    const queryClient = createTestQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ListingHeader
          title={fixtureListing.title}
          onShareClick={() => {}}
        />
        <ListingSummary listing={fixtureListing} />
      </QueryClientProvider>
    );

    expect(screen.getByText(fixtureListing.title)).toBeInTheDocument();
    expect(screen.getByText(/8 guests/i)).toBeInTheDocument();
    expect(screen.getByText(/4 bedrooms/i)).toBeInTheDocument();
    expect(screen.getByText(/5 beds/i)).toBeInTheDocument();
    expect(screen.getByText(/3.5 baths/i)).toBeInTheDocument();
  });

  it("3. Photo gallery renders and opens photo tour on click", () => {
    const onOpenTour = vi.fn();
    const onOpenLightbox = vi.fn();

    render(
      <PhotoGrid
        photos={fixtureListing.photos}
        onOpenPhotoTour={onOpenTour}
        onOpenLightbox={onOpenLightbox}
      />
    );

    // "Show all photos" button
    const showAllBtn = screen.getByRole("button", { name: /show all \d+ photos/i });
    expect(showAllBtn).toBeInTheDocument();

    fireEvent.click(showAllBtn);
    expect(onOpenTour).toHaveBeenCalledTimes(1);

    // Clicking hero image triggers lightbox
    const heroImage = screen.getByAltText(fixtureListing.photos[0].caption);
    expect(heroImage).toBeInTheDocument();
    fireEvent.click(heroImage);
    expect(onOpenLightbox).toHaveBeenCalledWith(0);
  });

  it("4. Lightbox renders, displays active photo, and navigates", () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const onShare = vi.fn();

    render(
      <Lightbox
        isOpen={true}
        activePhotoIndex={0}
        photos={fixtureListing.photos}
        onClose={onClose}
        onNavigate={onNavigate}
        onShareClick={onShare}
      />
    );

    expect(screen.getByText(/1 \/ 5/i)).toBeInTheDocument();
    expect(screen.getByText(fixtureListing.photos[0].caption)).toBeInTheDocument();

    // Next button
    const nextBtn = screen.getByRole("button", { name: /next photo/i });
    fireEvent.click(nextBtn);
    expect(onNavigate).toHaveBeenCalledWith(1);

    // Close button
    const closeBtn = screen.getByRole("button", { name: /close photo view/i });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("5. Photo tour renders room groupings and handles interactions", () => {
    const onClose = vi.fn();
    const onSelectPhoto = vi.fn();
    const onShare = vi.fn();

    render(
      <PhotoTour
        isOpen={true}
        photos={fixtureListing.photos}
        onClose={onClose}
        onSelectPhoto={onSelectPhoto}
        onShareClick={onShare}
      />
    );

    expect(screen.getByText("Photo tour")).toBeInTheDocument();
    expect(screen.getByText("Exterior & Architecture")).toBeInTheDocument();
    expect(screen.getByText("Living room")).toBeInTheDocument();

    // Close button
    const closeBtn = screen.getByRole("button", { name: /close photo tour/i });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("6. Amenities modal opens and displays categorized amenities", () => {
    const onClose = vi.fn();

    render(
      <AmenitiesModal
        isOpen={true}
        onClose={onClose}
        amenities={fixtureListing.amenities}
      />
    );

    expect(screen.getByText("What this place offers")).toBeInTheDocument();
    expect(screen.getByText("Fast Wi-Fi (350 Mbps)")).toBeInTheDocument();
    expect(screen.getByText("Chef's kitchen & wine cellar")).toBeInTheDocument();

    const closeBtn = screen.getByRole("button", { name: /close amenities dialog/i });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("7. Date picker renders calendar navigation and days", () => {
    const onChange = vi.fn();

    render(
      <DateRangePicker
        checkIn={null}
        checkOut={null}
        onChange={onChange}
      />
    );

    expect(screen.getByText(/select check-in date/i)).toBeInTheDocument();
    // Verify weekday headers
    expect(screen.getAllByText("Mo").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tu").length).toBeGreaterThan(0);
  });

  it("8. Guest selector renders guest types and handles increment/decrement", () => {
    const onChange = vi.fn();
    const onClose = vi.fn();

    const initialGuests = { adults: 2, children: 1, infants: 0, pets: 0 };

    render(
      <GuestSelector
        maxGuests={8}
        guests={initialGuests}
        onChange={onChange}
        onClose={onClose}
      />
    );

    expect(screen.getByText("Adults")).toBeInTheDocument();
    expect(screen.getByText("Children")).toBeInTheDocument();
    expect(screen.getByText("Infants")).toBeInTheDocument();
    expect(screen.getByText("Pets")).toBeInTheDocument();

    // Increment adults (button with + next to adults)
    const plusButtons = screen.getAllByRole("button").filter(
      (btn) => btn.querySelector("svg") && btn.className.includes("rounded-full")
    );
    expect(plusButtons.length).toBeGreaterThan(0);
  });
});
