'use client';

import React from 'react';
import { Camera } from 'lucide-react';
import { useKalaga } from '@/components/providers/KalagaProvider';
import { Button } from '@/components/ui/button';

export default function ShareTargetPage() {
  const { openVisionDialog } = useKalaga();

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center space-y-4 px-4 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]">
        <Camera className="h-6 w-6 text-[#F45B69]" />
      </div>
      <h1 className="font-display text-2xl font-bold uppercase">
        Captura Recebida via PWA Share Target
      </h1>
      <p className="text-sm text-[var(--text-secondary)]">
        Abra o leitor OCR para analisar a foto compartilhada do PlayStation App e revisar o diff antes de salvar.
      </p>
      <Button
        type="button"
        onClick={openVisionDialog}
        className="h-11 bg-[#F45B69] px-6 font-semibold text-[#0E0D11] hover:bg-[#FF6E7B]"
      >
        Analisar Captura (OCR)
      </Button>
    </div>
  );
}
