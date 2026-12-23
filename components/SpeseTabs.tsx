import Link from 'next/link'
import { PageHeader } from '@/components/HeaderActions'
import { SEGMENTED_TRACK, segmentClass } from '@/components/ui/SegmentedControl'
import { SPESE_TABS } from '@/lib/nav'

/**
 * La testa delle tre schermate di «Spese». Sono tre pagine vere, ognuna con il
 * suo indirizzo e il suo caricamento: anche lo scheletro usa questa, così
 * passando da una scheda all'altra titolo e schede non si muovono.
 */
export function SpeseTabs({ active }: { active: (typeof SPESE_TABS)[number]['href'] }) {
  return (
    <>
      <PageHeader title="Spese" />
      <nav aria-label="Sezioni di Spese" className={SEGMENTED_TRACK}>
        {SPESE_TABS.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === active ? 'page' : undefined} className={`${segmentClass(href === active)} max-[26rem]:flex-auto max-[26rem]:px-1.5 max-[22rem]:text-detail`}>{label}</Link>
        ))}
      </nav>
    </>
  )
}
