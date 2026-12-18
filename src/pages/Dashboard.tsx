import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import LoadingScreen from "../components/common/LoadingScreen";
import { useAuth } from "../lib/auth/AuthContext";
import { useMinimumLoadingTime } from "../lib/useMinimumLoadingTime";

// Every panel page is its own chunk: the 3D preview/editor pages pull in three.js, which a curator
// browsing tables (or a buyer checking offers) shouldn't have to download first.
const SuperAdminPanel = lazy(() => import("../components/panel/SuperAdminPanel"));
const OrganizationDetailPage = lazy(() => import("../components/panel/OrganizationDetailPage"));
const AdminExhibitionPreviewPage = lazy(() => import("../components/panel/AdminExhibitionPreviewPage"));
const CuratorPanel = lazy(() => import("../components/panel/CuratorPanel"));
const OrgArtistDetailPage = lazy(() => import("../components/panel/OrgArtistDetailPage"));
const NewExhibitionPage = lazy(() => import("../components/panel/NewExhibitionPage"));
const EditExhibitionPage = lazy(() => import("../components/panel/EditExhibitionPage"));
const NewExhibitionTemplatePage = lazy(() => import("../components/panel/NewExhibitionTemplatePage"));
const EditExhibitionTemplatePage = lazy(() => import("../components/panel/EditExhibitionTemplatePage"));
const ExhibitionTemplatePreviewPage = lazy(() => import("../components/panel/ExhibitionTemplatePreviewPage"));
const AddArtworkPage = lazy(() => import("../components/panel/AddArtworkPage"));
const ExhibitionPreviewPage = lazy(() => import("../components/panel/ExhibitionPreviewPage"));
const ArtistPanel = lazy(() => import("../components/panel/ArtistPanel"));
const NewArtworkPage = lazy(() => import("../components/panel/NewArtworkPage"));
const EditArtworkPage = lazy(() => import("../components/panel/EditArtworkPage"));
const BuyerPanel = lazy(() => import("../components/panel/BuyerPanel"));
const OrderDetailPage = lazy(() => import("../components/panel/orders/OrderDetailPage"));

// Markalı LoadingScreen'in hızlı bağlantılarda tek karelik bir "çakma" gibi
// görünmesini önler — gerçek bir gecikme eklemiyor, sadece gösterimi en az
// bu kadar sürdürüyor (bkz. useMinimumLoadingTime.ts).
const MIN_LOADING_SCREEN_MS = 1500;

// /dashboard/* — every authenticated role lands here (Header's "Panel" link,
// and Login's post-login redirect), but each role sees a different panel.
// Each role gets its own URL namespace (organization/artist/buyer/admin) so
// two roles' same-named sections (both CuratorPanel and ArtistPanel have an
// "offers" tab, for instance) never collide on one path —
// /dashboard/organization/offers vs /dashboard/artist/offers stay distinct.
// A logged-in user only ever matches their own role's namespace; anything
// else (bare /dashboard, an unknown section, another role's URL typed by
// hand) falls through the wildcard route to that role's default section.
// Not reachable unauthenticated: unlike gallery browsing, these panels
// assume a logged-in user (BuyerPanel's offer list, etc.), so a direct/
// stale visit here without a session bounces back to /home instead of
// rendering broken authenticated-only queries.
export default function Dashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const showLoadingScreen = useMinimumLoadingTime(isLoading, MIN_LOADING_SCREEN_MS);

  if (showLoadingScreen) {
    return <LoadingScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/home" replace />;
  }

  const onBack = () => navigate("/home");

  return <Suspense fallback={<LoadingScreen />}>{roleRoutes(user?.role, onBack)}</Suspense>;
}

function roleRoutes(role: string | undefined, onBack: () => void) {
  switch (role) {
    case "SUPERADMIN":
      return (
        <Routes>
          <Route path="admin/organizations" element={<SuperAdminPanel onBack={onBack} />} />
          <Route path="admin/account" element={<SuperAdminPanel onBack={onBack} section="account" />} />
          <Route path="admin/users" element={<SuperAdminPanel onBack={onBack} section="users" />} />
          <Route
            path="admin/organizations/:organizationId"
            element={<OrganizationDetailPage onBack={onBack} />}
          />
          <Route
            path="admin/organizations/:organizationId/exhibitions/:exhibitionId/preview"
            element={<AdminExhibitionPreviewPage />}
          />
          <Route path="*" element={<Navigate to="admin/organizations" replace />} />
        </Routes>
      );
    case "GALLERY_ADMIN":
      return (
        <Routes>
          <Route
            path="organization/exhibitions/new-exhibition"
            element={<NewExhibitionPage onBack={onBack} />}
          />
          <Route
            path="organization/exhibitions/edit/:exhibitionId"
            element={<EditExhibitionPage onBack={onBack} />}
          />
          <Route
            path="organization/exhibitions/add-artwork/:exhibitionId"
            element={<AddArtworkPage onBack={onBack} />}
          />
          <Route
            path="organization/exhibitions/preview/:exhibitionId"
            element={<ExhibitionPreviewPage />}
          />
          <Route
            path="organization/exhibition-templates/new"
            element={<NewExhibitionTemplatePage onBack={onBack} />}
          />
          <Route
            path="organization/exhibition-templates/edit/:templateId"
            element={<EditExhibitionTemplatePage onBack={onBack} />}
          />
          <Route
            path="organization/exhibition-templates/preview/:templateId"
            element={<ExhibitionTemplatePreviewPage />}
          />
          <Route
            path="organization/artists/:artistId"
            element={<OrgArtistDetailPage onBack={onBack} />}
          />
          <Route
            path="organization/sales/:orderId"
            element={<OrderDetailPage side="seller" onBack={onBack} />}
          />
          <Route
            path="organization/orders/:orderId"
            element={<OrderDetailPage side="buyer" onBack={onBack} />}
          />
          <Route path="organization/:section" element={<CuratorPanel onBack={onBack} />} />
          <Route path="*" element={<Navigate to="organization/exhibitions" replace />} />
        </Routes>
      );
    case "SELLER":
      return (
        <Routes>
          <Route path="artist/artworks/new-artwork" element={<NewArtworkPage onBack={onBack} />} />
          <Route path="artist/artworks/edit/:artworkId" element={<EditArtworkPage onBack={onBack} />} />
          <Route path="artist/sales/:orderId" element={<OrderDetailPage side="seller" onBack={onBack} />} />
          <Route path="artist/orders/:orderId" element={<OrderDetailPage side="buyer" onBack={onBack} />} />
          <Route path="artist/:section" element={<ArtistPanel onBack={onBack} />} />
          <Route path="*" element={<Navigate to="artist/artworks" replace />} />
        </Routes>
      );
    default:
      // Plain visitor/buyer — artist onboarding is invite-only now (a
      // curator adds them via CuratorPanel's "Sanatçılarım"), so anyone
      // without that role just tracks their own offers here instead of
      // being forced into ArtistPanel's profile-creation form.
      return (
        <Routes>
          <Route path="buyer/orders/:orderId" element={<OrderDetailPage side="buyer" onBack={onBack} />} />
          <Route path="buyer/:section" element={<BuyerPanel onBack={onBack} />} />
          <Route path="*" element={<Navigate to="buyer/my-offers" replace />} />
        </Routes>
      );
  }
}
