import { BookOpen, CheckCircle2, Info, Scale } from 'lucide-react';
import { GAME_CATALOG, type GameType } from '@shared/types';
import { GAME_OFFICIAL_RULES } from '@shared/gameRules';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { cn } from './ui/utils';
import { GAME_BRAND_REGISTRY, GameLogo } from './GameLogo';

interface RulesDialogProps {
  gameType: GameType;
  triggerLabel?: string;
  triggerClassName?: string;
}

const MOBILE_TAB_LABELS: Record<'core' | 'special' | 'endgame', string> = {
  core: 'Cách chơi',
  special: 'Đặc biệt',
  endgame: 'Thắng · Hòa',
};

export function RulesDialog({
  gameType,
  triggerLabel = 'Luật',
  triggerClassName,
}: RulesDialogProps) {
  const meta = GAME_CATALOG[gameType];
  const rulebook = GAME_OFFICIAL_RULES[gameType];
  const brand = GAME_BRAND_REGISTRY[gameType];

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className={cn('min-h-[44px]', triggerClassName)}>
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>{triggerLabel}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl sm:max-w-3xl max-h-[88vh] p-0 flex flex-col overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="shrink-0 border-b border-[#E5E5E5] bg-white px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3.5 pr-8">
            <GameLogo
              gameType={gameType}
              size={48}
              decorative
              className="h-12 w-12 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="pr-0 text-lg sm:text-xl font-extrabold text-[#171717]">
                  {meta.name}
                </DialogTitle>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
                  <Scale className="h-3 w-3 shrink-0" />
                  <span>{rulebook.authorityBadge}</span>
                </span>
              </div>
              <div className="mt-1">
                <span
                  className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: brand.palette.surface,
                    borderColor: brand.palette.border,
                    color: brand.palette.ink,
                  }}
                >
                  {brand.editionTag}
                </span>
              </div>
            </div>
          </div>

          <DialogDescription className="mt-2.5 text-xs sm:text-sm text-[#737373] leading-relaxed">
            {meta.tagline}
          </DialogDescription>

          {/* Quick Facts Strip */}
          <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {rulebook.quickFacts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                  {fact.label}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[#171717] leading-snug">
                  {fact.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Multi-Tab Rulebook Content */}
        <Tabs defaultValue="core" className="flex-1 min-h-0 flex flex-col">
          <div className="shrink-0 bg-[#FAFAFA] border-b border-[#E5E5E5] px-5 py-3 sm:px-6">
            <TabsList className="grid w-full grid-cols-3 bg-white border border-[#E5E5E5]">
              {rulebook.tabs.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="text-xs sm:text-sm px-2 py-2"
                >
                  <span className="sm:hidden">{MOBILE_TAB_LABELS[tab.id]}</span>
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            {rulebook.tabs.map((tab) => (
              <TabsContent key={tab.id} value={tab.id} className="mt-0 flex flex-col gap-4">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#DC2626] sm:hidden">
                  {tab.label}
                </h3>

                <ul className="flex flex-col gap-3">
                  {tab.items.map((item) => (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3.5"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-[#171717] leading-snug">
                          {item.title}
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-[#525252] leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {tab.table && (
                  <div className="flex flex-col gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#737373]">
                      {tab.table.caption}
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-[#E5E5E5] bg-white">
                      <table className="w-full text-left text-xs sm:text-sm border-collapse">
                        <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                          <tr>
                            {tab.table.headers.map((header) => (
                              <th key={header} className="px-3.5 py-2.5 whitespace-nowrap">
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E5]">
                          {tab.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="align-top hover:bg-[#FAFAFA]">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3.5 py-2.5 leading-relaxed ${
                                    cIdx === 0
                                      ? 'font-bold text-[#171717] whitespace-nowrap'
                                      : 'text-[#525252]'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Highlighted Key Distinction Callout */}
                <div className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                  <Info className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                  <p className="text-xs sm:text-sm text-[#991B1B] leading-relaxed">
                    <strong className="font-bold text-[#7F1D1D]">Lưu ý chuẩn luật: </strong>
                    {rulebook.keyDistinction}
                  </p>
                </div>
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
