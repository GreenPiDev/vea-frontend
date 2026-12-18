import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import ArtworkDetailCard from '../components/ArtworkDetailCard';
import Header from '../components/layout/Header';
import { ApiError } from '../lib/api/client';
import { useArtwork } from '../lib/api/domains/artworks';
import { toArtworkInfo } from '../lib/artworkInfo';

/** One artwork on its own page — where the "Eserler" grid and shared links lead. */
export default function ArtworkPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { data, isLoading, error } = useArtwork(id);
  const artwork = useMemo(() => data && toArtworkInfo(data), [data]);

  return (
    <div ref={scrollRef} className="fixed inset-0 overflow-y-auto bg-brand-50 text-brand-950">
      <Header scrollTargetRef={scrollRef} solid />
      <main className="mx-auto max-w-7xl px-4 pb-6 pt-20 sm:px-6">
        {/* Came from the grid → a real "back", which keeps its filters and scroll position. */}
        <Link
          to="/artworks"
          onClick={(e) => {
            if ((location.state as { fromCatalog?: boolean } | null)?.fromCatalog !== true) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            navigate(-1);
          }}
          className="mb-3 inline-block py-2 text-sm font-medium text-brand-700 hover:text-brand-950"
        >
          {t('artworkPageBack')}
        </Link>
        {isLoading && (
          <div
            aria-busy="true"
            aria-label={t('listLoading')}
            className="h-[60vh] rounded-xl bg-brand-100 motion-safe:animate-pulse"
          />
        )}
        {!artwork && error && (
          <p className="py-24 text-center text-brand-700">
            {t(error instanceof ApiError && error.status === 404 ? 'artworkPageNotFound' : 'artworkPageError')}
          </p>
        )}
        {artwork && <ArtworkDetailCard key={id} artwork={artwork} exhibitionId={null} onShowIn={data?.exhibition} />}
      </main>
    </div>
  );
}
