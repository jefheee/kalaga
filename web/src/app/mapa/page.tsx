import { Suspense } from 'react';
import { LeonidaMap } from '@/components/map/LeonidaMap';

export default async function MapaPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string }>;
}) {
  const params = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center text-sm text-[var(--text-secondary)]">
          Carregando mapa de Leonida...
        </div>
      }
    >
      <LeonidaMap initialEntityId={params.entity ?? null} />
    </Suspense>
  );
}
