import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Artwork } from "./components/3d/artworks";
import { adaptApiExhibition, previewAccentColor } from "./components/3d/backendAdapter";
import { toFurnitureDef } from "./components/3d/furniture";
import { buildRoomLayout } from "./components/3d/galleryLayout";
import { orderArtworkTour } from "./components/3d/artworkTour";
import type { SeatSpot } from "./components/3d/seating";
import ExhibitionSelect, { type ExhibitionCard } from "./components/ExhibitionSelect";
import ArtworkDetailCard from "./components/ArtworkDetailCard";
import ArtworkLabelModal from "./components/ArtworkLabelModal";
import ArtworkThumbnailRail from "./components/ArtworkThumbnailRail";
import ArtworkIconOverlay from "./components/ArtworkIconOverlay";
import { createIconPositionStore } from "./lib/iconPositionStore";
import { createArtworkGoToStore } from "./lib/artworkGoToStore";
import GallerySceneCanvas from "./components/common/GallerySceneCanvas";
import FullscreenToggleButton from "./components/common/FullscreenToggleButton";
import LoadingScreen from "./components/common/LoadingScreen";
import ExhibitionActionBar from "./components/scene/ExhibitionActionBar";
import MusicControls from "./components/scene/MusicControls";
import { ActionBarButton, ActionBarDivider } from "./components/scene/ExhibitionActionBar";
import { ChevronLeftIcon, ChevronRightIcon, FirstArtworkIcon, PeopleIcon } from "./components/layout/icons";
import { stepArtworkIndex } from "./lib/artworkStepper";
import Header from "./components/layout/Header";
import { usePublicExhibitions, useExhibition } from "./lib/api/domains/exhibitions";
import { useFurnitureAssetsByOrganization } from "./lib/api/domains/furnitureAssets";
import { useExhibitionVisitorCount } from "./lib/socket/useExhibitionVisitorCount";
import { useExhibitionArtworkSoldSync } from "./lib/socket/useExhibitionArtworkSoldSync";
import { useMinimumLoadingTime, GALLERY_SCENE_MIN_LOADING_MS } from "./lib/useMinimumLoadingTime";
import { usePreloadImages } from "./lib/usePreloadImages";
import { enterMobileImmersive } from "./lib/mobileImmersive";
import { getViewOrientation } from "./lib/viewOrientation";
import OrientationToggleButton from "./components/scene/OrientationToggleButton";
import { useForcedLandscape, usePortraitLayout } from "./lib/useForcedLandscape";
import { isTouchPrimaryDevice } from "./lib/navigationMode";
import { sharedArtworkIdFromSearch } from "./lib/share";
import "./App.css";

export default function App() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // /exhibition/:id (ArtworkList.tsx's "on display" links, opened in a new
  // tab) drops the artist straight into that exhibition's 3D scene. The
  // older `/?exhibition=<id>` query-param form is still read as a fallback
  // for any stale bookmarked links — read once on mount. The URL cleanup
  // (below, in an effect) is deliberately kept out of this initializer:
  // StrictMode double-invokes state initializers in dev, and a
  // read-then-strip side effect inside it would strip the query string on
  // the first invocation, then read nothing on the second — losing the id.
  const { id: routeExhibitionId } = useParams<{ id?: string }>();
  const [selectedId, setSelectedId] = useState<string | null>(
    () => routeExhibitionId ?? new URLSearchParams(window.location.search).get("exhibition")
  );
  const [locked, setLocked] = useState(false);
  // Icon positions live in a store read by ArtworkIconOverlay — as App state they re-rendered App and the
  // whole Canvas ~10×/s while walking. App only hears about the nearest painting (thumbnail rail highlight).
  const [iconStore] = useState(createIconPositionStore);
  const [nearestArtworkId, setNearestArtworkId] = useState<string | null>(null);
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  // The wall label opened by clicking it in the scene (ArtworkLabelModal).
  const [labelArtwork, setLabelArtwork] = useState<Artwork | null>(null);
  const overlayOpen = Boolean(selectedArtwork || labelArtwork);
  const [nearestSeat, setNearestSeat] = useState<SeatSpot | null>(null);
  const [seatedSpot, setSeatedSpot] = useState<SeatSpot | null>(null);
  // Thumbnail rail / action bar → go to a painting (ArtworkGoTo.tsx inside the Canvas), through a store
  // rather than state so a request doesn't re-render the Canvas tree (lib/artworkGoToStore.ts).
  const [goToStore] = useState(createArtworkGoToStore);
  // Seçim anında true olup `exhibition` hazır olunca otomatik false'a dönen
  // bu bayrak, kart tıklamasından sonra (sergi önbellekte olsa bile)
  // LoadingScreen'in garanti gösterilmesini sağlıyor (bkz.
  // useMinimumLoadingTime ile birleşimi altta).
  const [enteringExhibition, setEnteringExhibition] = useState(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const exhibitionSelectScrollRef = useRef<HTMLDivElement | null>(null);
  // Whether the pointer was actually locked (player was walking) at the
  // moment the info card opened — only re-request pointer lock on close if
  // it was, so opening the card before ever clicking into the scene doesn't
  // force a lock the visitor never asked for.
  const pointerWasLockedRef = useRef(false);

  const forcedLandscape = useForcedLandscape();
  const portraitLayout = usePortraitLayout();
  // Phones/tablets have no Enter key: sitting down/standing up gets an on-screen button instead.
  const [touchDevice] = useState(isTouchPrimaryDevice);
  const { data: backendExhibitions } = usePublicExhibitions();

  // Every exhibition comes from the backend (the static demo rooms were removed before launch, 2026-11-25).
  const backendId = selectedId ?? "";
  // Kept as a live query (not copied into local state once) so that if this
  // exhibition's cached detail is stale (e.g. fetched earlier before an
  // artwork was placed on it), the background refetch TanStack Query does
  // automatically still reaches the screen — a one-shot "adapt once on
  // fetch, then forget the query" effect would freeze on whatever data
  // happened to be cached at the moment of the first click.
  const { data: backendDetail, isLoading: backendLoading } = useExhibition(backendId);
  const { data: furnitureAssets } = useFurnitureAssetsByOrganization(
    backendDetail?.exhibitionTemplate?.organizationId ?? null
  );

  const exhibition = useMemo(() => {
    if (backendDetail) return adaptApiExhibition(backendDetail, (furnitureAssets ?? []).map(toFurnitureDef));
    return null;
  }, [backendDetail, furnitureAssets]);

  // In visiting order (artworkTour.ts): the rail and the action bar's first / previous / next follow it.
  const exhibitionArtworks = useMemo(() => {
    const artworks = exhibition?.artworks ?? [];
    if (!exhibition || artworks.length < 2) return artworks;
    const layout = exhibition.customLayout ?? buildRoomLayout(exhibition.roomSize ?? [10, 10], exhibition.wallHeight);
    return orderArtworkTour(artworks, [layout.playerStart[0], layout.playerStart[2]], layout.playerStartYaw, layout.walls);
  }, [exhibition]);

  // Preloaded outside the 3D canvas (see usePreloadImages's doc comment) so the loading
  // screen below can stay up until every painting's image is actually ready, instead of
  // the player spawning into a room where some walls are still visibly empty.
  const artworkImageUrls = useMemo(() => exhibitionArtworks.map((a) => a.image), [exhibitionArtworks]);
  const artworkImagesReady = usePreloadImages(artworkImageUrls);

  const showExhibitionLoadingScreen = useMinimumLoadingTime(
    (enteringExhibition && !exhibition) ||
      (Boolean(backendId) && backendLoading) ||
      (Boolean(exhibition) && !artworkImagesReady),
    GALLERY_SCENE_MIN_LOADING_MS
  );

  // Sergi hazır olur olmaz bayrağı indiriyor — aksi halde "← Sergiler" ile
  // seçiciye dönüldüğünde (`exhibition` tekrar null'a düşünce) bu bayrak
  // hâlâ true kalıp loading ekranını yanlışlıkla yeniden tetikleyebilirdi.
  useEffect(() => {
    if (exhibition) setEnteringExhibition(false);
  }, [exhibition]);

  // Shared artwork link (`/exhibition/:id?artwork=<artworkId>`, lib/share.ts): once the room is on screen, put
  // the visitor in front of that work and open its card. Read from the live location (not once on mount) so
  // following such a link from inside the app works too; the param is dropped after use, so a refresh or a
  // copied address bar doesn't reopen the card. A work no longer in the room just leaves the visitor at the spawn.
  const sharedArtworkId = sharedArtworkIdFromSearch(location.search);
  useEffect(() => {
    if (!sharedArtworkId || !exhibition || showExhibitionLoadingScreen) return;
    const artwork = exhibitionArtworks.find((a) => a.artworkId === sharedArtworkId);
    if (artwork) {
      currentArtworkIdRef.current = artwork.id;
      goToStore.request({ artworkId: artwork.id, glide: false });
      pointerWasLockedRef.current = false;
      setSelectedArtwork(artwork);
    }
    navigate(location.pathname, { replace: true });
  }, [sharedArtworkId, exhibition, exhibitionArtworks, showExhibitionLoadingScreen, goToStore, navigate, location.pathname]);

  // Stays null for the static demo exhibitions (their ids don't exist in
  // the backend, so ExhibitionGateway.handleJoin silently no-ops) — the HUD
  // badge below simply doesn't render in that case, no special-casing needed.
  const visitorCount = useExhibitionVisitorCount(exhibition?.id);
  // A sale approved while visitors are inside shows up on the spot (red dot, offer form gone) — no reload,
  // no scene rebuild (lib/liveSoldArtworks.ts).
  useExhibitionArtworkSoldSync(exhibition?.id);


  function openArtworkDetail(artwork: Artwork) {
    pointerWasLockedRef.current = locked;
    document.exitPointerLock();
    setSelectedArtwork(artwork);
  }

  function closeArtworkDetail() {
    setSelectedArtwork(null);
    if (pointerWasLockedRef.current) {
      canvasElRef.current?.requestPointerLock();
    }
  }

  function openArtworkLabel(artwork: Artwork) {
    pointerWasLockedRef.current = locked;
    document.exitPointerLock();
    setLabelArtwork(artwork);
  }

  function closeArtworkLabel() {
    setLabelArtwork(null);
    if (pointerWasLockedRef.current) {
      canvasElRef.current?.requestPointerLock();
    }
  }

  // Thumbnail rail: stand up if seated, then teleport in front of the painting (ArtworkGoTo.tsx).
  // `glide`: slide there instead of teleporting (the action bar's first/previous/next).
  function walkToArtwork(artwork: Artwork, glide = false) {
    if (seatedSpot) setSeatedSpot(null);
    currentArtworkIdRef.current = artwork.id;
    goToStore.request({ artworkId: artwork.id, glide });
  }

  // Action bar's first/previous/next: stepped from the painting the visitor is at — the one they were last
  // sent to, or the one they walked up to themselves (the nearest in-range painting, when it changes). A ref:
  // nothing on screen shows it, so changing it must not re-render.
  const currentArtworkIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (nearestArtworkId) currentArtworkIdRef.current = nearestArtworkId;
  }, [nearestArtworkId]);

  function goToArtworkAt(index: number) {
    const artwork = exhibitionArtworks[index];
    if (artwork) walkToArtwork(artwork, true);
  }

  function stepArtwork(dir: 1 | -1) {
    const current = exhibitionArtworks.findIndex((a) => a.id === currentArtworkIdRef.current);
    goToArtworkAt(stepArtworkIndex(current, exhibitionArtworks.length, dir));
  }

  // The memoised GallerySceneCanvas gets callbacks that never change identity; they read the latest handlers
  // from this ref, so App re-renders (nearest painting, open card, seat hint) don't reach the Canvas tree.
  const sceneHandlersRef = useRef({
    artworkClick: (_id: string) => {},
    labelClick: (_id: string) => {},
  });
  sceneHandlersRef.current = {
    artworkClick: (id) => {
      const artwork = exhibitionArtworks.find((a) => a.id === id);
      if (artwork) openArtworkDetail(artwork);
    },
    labelClick: (id) => {
      const artwork = exhibitionArtworks.find((a) => a.id === id);
      if (artwork) openArtworkLabel(artwork);
    },
  };
  const [sceneCallbacks] = useState(() => ({
    onArtworkClick: (id: string) => sceneHandlersRef.current.artworkClick(id),
    onLabelClick: (id: string) => sceneHandlersRef.current.labelClick(id),
    onCanvasReady: (el: HTMLCanvasElement) => {
      canvasElRef.current = el;
    },
  }));

  // From the label to the full card: pointer-lock state carries over (closing the card resumes it).
  function showLabelDetails(artwork: Artwork) {
    setLabelArtwork(null);
    setSelectedArtwork(artwork);
  }

  // Enter/Space state machine for sitting down / standing up. Pointer lock is
  // left untouched the whole time sitting: there's no real DOM UI to show a
  // cursor for, and mouse-look needs to stay active ("etrafı izleme serbest
  // kalır").
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (seatedSpot) {
        if (e.code === "Enter" || e.code === "Space" || e.code === "NumpadEnter" || e.code === "Escape") {
          e.preventDefault();
          setSeatedSpot(null);
        }
        return;
      }
      if (overlayOpen || !nearestSeat) return;
      if (e.code !== "Enter" && e.code !== "Space" && e.code !== "NumpadEnter") return;
      e.preventDefault();
      setSeatedSpot(nearestSeat);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overlayOpen, nearestSeat, seatedSpot]);

  // Escape deliberately does NOT close the open detail card — only its own
  // ✕ button does. Browsers disqualify an Escape keypress from ever being
  // a valid gesture for requestPointerLock() (it's reserved as the
  // always-available pointer-lock exit key), so closing via Escape could
  // never silently reacquire the lock like the ✕ click does — it would
  // always need an extra click, unlike ✕. Keeping the only close path be
  // one that's guaranteed to reacquire the lock avoids that inconsistency.

  // Strip the `?exhibition=` param after it's been read into state, so a
  // refresh/back-navigation doesn't keep re-selecting it.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("exhibition")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  // Keeps selectedId in sync with the URL param on every change, not just
  // its initial value — selecting a card below navigates to
  // /exhibition/:id rather than calling setSelectedId directly, so the
  // address bar actually reflects which exhibition is open
  // (deep-linkable/shareable, same as ArtworkList.tsx's "on display" links
  // already relied on), and a browser-back from /exhibition/:id to /home
  // correctly drops back to the selector instead of leaving the 3D scene
  // mounted under a URL that no longer names an exhibition.
  const isInitialRouteSync = useRef(true);
  useEffect(() => {
    if (isInitialRouteSync.current) {
      isInitialRouteSync.current = false;
      return;
    }
    setSelectedId(routeExhibitionId ?? null);
  }, [routeExhibitionId]);

  const backendCards: ExhibitionCard[] = useMemo(
    () =>
      (backendExhibitions ?? []).map((e) => ({
        id: e.id,
        name: e.title,
        subtitle: e.description ?? "",
        accent: previewAccentColor(e.sceneConfig),
      })),
    [backendExhibitions]
  );

  if (!exhibition) {
    // Either nothing picked yet, or a backend exhibition is still loading
    // (backendId set, backendDetail not in yet), or adaptation failed (e.g.
    // an unknown templateId) — all fall back to the selector.
    if (showExhibitionLoadingScreen) {
      return <LoadingScreen />;
    }
    return (
      <>
        <Header scrollTargetRef={exhibitionSelectScrollRef} />
        <ExhibitionSelect
          exhibitions={backendCards}
          onSelect={(id) => {
            // Mobile: fullscreen + the orientation lock must start inside this tap (browsers require a user
            // gesture); GallerySceneCanvas releases both when the visitor leaves the exhibition. No orientation
            // chosen yet → the scene's chooser asks first and its tap starts them instead.
            const orientation = getViewOrientation();
            if (orientation) void enterMobileImmersive(orientation);
            setEnteringExhibition(true);
            navigate(`/exhibition/${id}`);
          }}
          containerRef={exhibitionSelectScrollRef}
        />
      </>
    );
  }

  return (
    <div className={`app-root${forcedLandscape ? " force-landscape" : ""}`}>
      {/* Mounted as an overlay rather than gating GallerySceneCanvas's mount — the Canvas
          below has to actually start rendering for its paintings' textures to begin
          loading in the first place (see usePreloadImages's doc comment); hiding it until
          images are ready would create a deadlock where they never start loading. This
          sits on top (LoadingScreen's own fixed/z-[9999]) until artworkImagesReady flips,
          so the player never sees the empty-walled room underneath while that happens. */}
      {showExhibitionLoadingScreen && <LoadingScreen />}
      <GallerySceneCanvas
        exhibition={exhibition}
        onLockChange={setLocked}
        onIconPositionsChange={iconStore.set}
        onCanvasReady={sceneCallbacks.onCanvasReady}
        seatedSpot={seatedSpot}
        onNearestSeatChange={setNearestSeat}
        onArtworkClick={sceneCallbacks.onArtworkClick}
        onLabelClick={sceneCallbacks.onLabelClick}
        goToStore={goToStore}
      />

      {/* Hidden while pointer-locked (the cursor is captured — nothing to click) and while a card is open. */}
      {!overlayOpen && !locked && (
        <ArtworkThumbnailRail
          artworks={exhibitionArtworks}
          activeId={nearestArtworkId}
          onSelect={(artwork) => walkToArtwork(artwork)}
          horizontal={portraitLayout}
        />
      )}

      <ArtworkIconOverlay
        store={iconStore}
        artworks={exhibitionArtworks}
        hidden={overlayOpen}
        onOpen={openArtworkDetail}
        onNearestChange={setNearestArtworkId}
      />

      {!touchDevice && !overlayOpen && !seatedSpot && nearestSeat && (
        <div className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-brand-200/20 bg-brand-950/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-brand-100 shadow-md">
          <span className="rounded-[4px] border border-brand-100/40 px-1 font-sans text-[9px] not-italic tracking-normal text-brand-50">
            ↵
          </span>
          {t("seatInteractHint")}
        </div>
      )}

      {!touchDevice && seatedSpot && (
        <div className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-brand-200/20 bg-brand-950/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-brand-100 shadow-md">
          <span className="rounded-[4px] border border-brand-100/40 px-1 font-sans text-[9px] not-italic tracking-normal text-brand-50">
            ↵ / Esc
          </span>
          {t("seatStandHint")}
        </div>
      )}

      {touchDevice && !overlayOpen && (seatedSpot || nearestSeat) && (
        <button
          type="button"
          onClick={() => setSeatedSpot(seatedSpot ? null : nearestSeat)}
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-brand-200/30 bg-brand-950/75 px-5 py-3 text-sm font-medium uppercase tracking-wide text-brand-50 shadow-lg backdrop-blur-md active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 4v9h10M7 13v7M17 13v7M7 9h8a2 2 0 0 1 2 2v2" />
          </svg>
          {t(seatedSpot ? "seatStandHint" : "seatInteractHint")}
        </button>
      )}

      {/* Visitor actions (artwork stepping, music).  Hidden like the thumbnail rail while pointer-locked or a card is open. */}
      <ExhibitionActionBar hidden={overlayOpen || locked}>
        {exhibitionArtworks.length > 0 && (
          <>
            <ActionBarButton label={t("actionGoToFirstArtwork")} onClick={() => goToArtworkAt(0)}>
              <FirstArtworkIcon className="h-5 w-5" />
            </ActionBarButton>
            <ActionBarButton label={t("actionPreviousArtwork")} onClick={() => stepArtwork(-1)}>
              <ChevronLeftIcon className="h-5 w-5" />
            </ActionBarButton>
            <ActionBarButton label={t("actionNextArtwork")} onClick={() => stepArtwork(1)}>
              <ChevronRightIcon className="h-5 w-5" />
            </ActionBarButton>
            <ActionBarDivider />
          </>
        )}
        <MusicControls />
      </ExhibitionActionBar>

      {labelArtwork && (
        <ArtworkLabelModal
          artwork={labelArtwork}
          onClose={closeArtworkLabel}
          onShowDetails={() => showLabelDetails(labelArtwork)}
        />
      )}

      {selectedArtwork && (
        <ArtworkDetailCard
          artwork={selectedArtwork}
          exhibitionId={exhibition.id}
          onClose={closeArtworkDetail}
          fullscreen={touchDevice}
        />
      )}

      {visitorCount !== null && (
        // Icon + number instead of a sentence: the live dot says "now", the people icon says "visitors".
        // The full sentence stays as tooltip / screen-reader label.
        <div
          role="status"
          aria-label={t("hudVisitorCount", { count: visitorCount })}
          title={t("hudVisitorCount", { count: visitorCount })}
          className="fixed right-3 top-3 z-40 flex items-center gap-1.5 rounded-full bg-black/55 py-1.5 pl-2.5 pr-3 text-sm font-semibold tabular-nums text-white backdrop-blur"
        >
          {/* Static on purpose: an endless CSS animation keeps the page compositing while the scene idles. */}
          <span className="h-2 w-2 rounded-full bg-green-400" aria-hidden="true" />
          <PeopleIcon className="h-4 w-4" />
          <span aria-hidden="true">{visitorCount}</span>
        </div>
      )}

      <div className="hud-controls">
        <button
          className="hud-button"
          onClick={() => {
            setLocked(false);
            setSelectedId(null);
            navigate("/home");
          }}
        >
          {t("backToExhibitionSelect")}
        </button>
        <FullscreenToggleButton />
        <OrientationToggleButton />
      </div>
    </div>
  );
}
