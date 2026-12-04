import { Suspense } from 'react';
import { LeonidaMap } from '@/components/map/LeonidaMap';

export default async function MapaPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; pin?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.pin ?? params.entity ?? null;

  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100dvh-7rem)] items-center justify-center text-sm text-[var(--text-secondary)] md:h-[calc(100dvh-3.5rem)]">
          Carregando mapa de Leonida...
        </div>
      }
    >
      <LeonidaMap initialEntityId={targetId} />
    </Suspense>
  );
}
