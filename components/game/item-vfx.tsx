'use client'

import type { CSSProperties, ReactNode } from 'react'
import { ITEMS } from '@/lib/game/data'
import { resolveItemVfxSpec, type ItemElement } from '@/lib/game/item-vfx'
import type { EquipmentRarity } from '@/lib/game/mmo-systems'
import { cn } from '@/lib/utils'

interface ItemVfxBoxProps {
  itemId: string
  rarity?: EquipmentRarity
  element?: ItemElement
  size?: 'xs' | 'sm' | 'md' | 'lg'
  selected?: boolean
  showVfx?: boolean
  className?: string
  children: ReactNode
}

const PARTICLE_OFFSETS = [
  { left: '16%', delay: '0s' },
  { left: '78%', delay: '0.45s' },
  { left: '46%', delay: '0.9s' },
  { left: '26%', delay: '1.35s' },
  { left: '66%', delay: '1.75s' },
  { left: '54%', delay: '0.25s' },
]

export function ItemVfxBox({
  itemId,
  rarity = 'common',
  element,
  size = 'md',
  selected = false,
  showVfx = true,
  className,
  children,
}: ItemVfxBoxProps) {
  const def = ITEMS[itemId]
  const effectiveRarity = rarity ?? def?.defaultRarity ?? 'common'
  const spec = resolveItemVfxSpec(effectiveRarity, {
    id: itemId,
    name: def?.name,
    element: element ?? def?.element,
    color: def?.color,
  })

  const hasEffect = (kind: (typeof spec.effects)[number]) => showVfx && spec.effects.includes(kind)
  const particleLimit = size === 'xs' ? Math.min(2, spec.particleCount) : size === 'sm' ? Math.min(3, spec.particleCount) : Math.min(6, spec.particleCount)

  return (
    <div
      data-rarity={effectiveRarity}
      data-element={spec.element}
      style={{
        background: spec.slotBgStyle,
        borderColor: selected ? '#facc15' : spec.borderColor,
        boxShadow:
          spec.intensity >= 3
            ? `inset 0 0 12px ${spec.glowColor}, 0 0 ${spec.intensity >= 5 ? 14 : 8}px ${spec.glowColor}`
            : spec.intensity >= 1
              ? `inset 0 0 8px ${spec.glowColor}`
              : undefined,
      } as CSSProperties}
      className={cn(
        'relative isolate flex items-center justify-center overflow-hidden rounded border-2 transition-colors',
        selected && 'ring-1 ring-amber-300',
        className,
      )}
    >
      {/* Layer 1: Breathing / Multi-layer Optical Bloom & Conic Aura */}
      {hasEffect('glow') && (
        <>
          <span
            aria-hidden
            className="item-vfx-breathe pointer-events-none absolute inset-0 rounded mix-blend-screen"
            style={{
              background:
                effectiveRarity === 'mythic'
                  ? `radial-gradient(circle at 50% 48%, rgba(255,255,255,0.22) 0%, ${spec.secondaryColor}52 28%, ${spec.primaryColor}42 54%, transparent 78%)`
                  : `radial-gradient(circle at 50% 48%, ${spec.primaryColor}4a 0%, ${spec.secondaryColor}1e 45%, transparent 75%)`,
            }}
          />
          {spec.intensity >= 4 && (
            <span
              aria-hidden
              className="item-vfx-rune-spin pointer-events-none absolute -inset-[18%] rounded-full opacity-35 mix-blend-screen"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg, ${spec.primaryColor}55 60deg, transparent 130deg, ${spec.secondaryColor}55 240deg, transparent 320deg)`,
              }}
            />
          )}
        </>
      )}

      {/* Layer 2: Rotating Smooth Geometric Rune Circle (Epic & Mythic) */}
      {hasEffect('rotating_rune') && (
        <img
          src="/assets/effects/rune_circle.png"
          alt=""
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-[5%] size-[90%] object-contain opacity-65 mix-blend-screen',
            effectiveRarity === 'mythic' ? 'item-vfx-rune-spin opacity-90' : 'item-vfx-rune-spin-rev',
          )}
          style={{
            filter: `drop-shadow(0 0 6px ${spec.primaryColor})`,
          }}
        />
      )}

      {/* Layer 3: Elemental Motif (Flame / Lightning / Ice / Shadow / Holy) */}
      {hasEffect('flame') && (
        <span
          aria-hidden
          className="item-vfx-breathe pointer-events-none absolute inset-x-[10%] bottom-0 h-[62%] rounded-t-full mix-blend-screen"
          style={{
            background:
              'radial-gradient(ellipse at bottom, rgba(255,237,213,0.45) 0%, rgba(255,115,29,0.52) 34%, rgba(251,191,36,0.18) 62%, transparent 84%)',
          }}
        />
      )}
      {hasEffect('lightning') && (
        <span
          aria-hidden
          className="item-vfx-rune-spin pointer-events-none absolute inset-[10%] rounded-full opacity-75 mix-blend-screen"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${spec.primaryColor}aa 22deg, #ffffffcc 32deg, transparent 58deg, transparent 180deg, ${spec.secondaryColor}aa 206deg, transparent 235deg)`,
            WebkitMaskImage: 'radial-gradient(circle, transparent 56%, black 60%, black 72%, transparent 76%)',
            maskImage: 'radial-gradient(circle, transparent 56%, black 60%, black 72%, transparent 76%)',
          }}
        />
      )}
      {hasEffect('ice') && (
        <span
          aria-hidden
          className="item-vfx-breathe pointer-events-none absolute inset-[6%] rounded mix-blend-screen"
          style={{
            background:
              'linear-gradient(135deg, rgba(224,242,254,0.34) 0%, transparent 44%, rgba(125,211,252,0.28) 100%)',
            boxShadow: 'inset 0 0 10px rgba(186,230,253,0.45)',
          }}
        />
      )}
      {hasEffect('shadow') && (
        <span
          aria-hidden
          className="item-vfx-breathe pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 50% 58%, rgba(168,85,247,0.48), rgba(15,5,25,0.42) 66%, transparent)',
          }}
        />
      )}
      {hasEffect('holy') && (
        <span
          aria-hidden
          className="item-vfx-breathe pointer-events-none absolute inset-[6%] rounded-full mix-blend-screen"
          style={{
            background: 'radial-gradient(circle, rgba(255,255,255,0.42) 0%, rgba(254,240,138,0.42) 38%, transparent 72%)',
          }}
        />
      )}

      {/* Layer 4: Animated Outer Border Glow (Legendary & Mythic) */}
      {hasEffect('animated_border') && (
        <span
          aria-hidden
          className="item-vfx-border-glow pointer-events-none absolute inset-0 rounded border"
          style={{
            borderColor: effectiveRarity === 'mythic' ? spec.secondaryColor : spec.primaryColor,
            boxShadow: `inset 0 0 10px ${spec.primaryColor}, 0 0 8px ${spec.glowColor}`,
          }}
        />
      )}

      {/* Layer 5: Item Artwork */}
      <div className="relative z-10 flex items-center justify-center">{children}</div>

      {/* Layer 6: Rising Luminous Energy Motes */}
      {hasEffect('aura') &&
        PARTICLE_OFFSETS.slice(0, particleLimit).map((pt, idx) => {
          const moteColor = idx % 2 === 0 ? spec.primaryColor : spec.secondaryColor
          return (
            <span
              key={idx}
              aria-hidden
              className="item-vfx-particle-up pointer-events-none absolute bottom-[16%] z-20 size-1.5 rounded-full mix-blend-screen"
              style={{
                left: pt.left,
                animationDelay: pt.delay,
                background: `radial-gradient(circle, #ffffff 0%, ${moteColor} 55%, transparent 100%)`,
                boxShadow: `0 0 6px ${moteColor}`,
              }}
            />
          )
        })}

      {/* Layer 7: Optical Diamond Flares & Anti-Aliased Star Sparkles */}
      {hasEffect('spark') && (
        <>
          <span
            aria-hidden
            className="item-vfx-spark pointer-events-none absolute right-[13%] top-[13%] z-20 size-2 mix-blend-screen"
            style={{
              background: `radial-gradient(circle, #ffffff 0%, ${spec.secondaryColor} 70%, transparent 100%)`,
              clipPath: 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)',
              filter: `drop-shadow(0 0 4px ${spec.secondaryColor})`,
            }}
          />
          {spec.intensity >= 3 && (
            <span
              aria-hidden
              className="item-vfx-spark pointer-events-none absolute bottom-[14%] left-[14%] z-20 size-1.5 mix-blend-screen"
              style={{
                animationDelay: '0.8s',
                background: `radial-gradient(circle, #ffffff 0%, ${spec.primaryColor} 70%, transparent 100%)`,
                clipPath: 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)',
                filter: `drop-shadow(0 0 4px ${spec.primaryColor})`,
              }}
            />
          )}
        </>
      )}
      {hasEffect('star_sparkles') && (
        <img
          src="/assets/effects/spark_star.png"
          alt=""
          aria-hidden
          className="item-vfx-spark pointer-events-none absolute right-[6%] top-[6%] z-20 size-4 object-contain mix-blend-screen"
          style={{ filter: `drop-shadow(0 0 6px ${spec.secondaryColor})` }}
        />
      )}

      {/* Layer 8: Diagonal Optical Shine Sweep (Rare, Legendary, Mythic) */}
      {hasEffect('shine_sweep') && (
        <span
          aria-hidden
          className="item-vfx-shine pointer-events-none absolute inset-y-0 left-0 z-20 w-[48%] mix-blend-screen"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent)',
          }}
        />
      )}

      {/* Layer 9: Feathered Periodic Pulse Ring (Legendary & Mythic) */}
      {hasEffect('periodic_burst') && (
        <span
          aria-hidden
          className="item-vfx-burst pointer-events-none absolute inset-[10%] z-20 rounded-full border mix-blend-screen"
          style={{
            borderColor: effectiveRarity === 'mythic' ? spec.secondaryColor : spec.primaryColor,
            boxShadow: `0 0 8px ${spec.primaryColor}, inset 0 0 6px ${spec.secondaryColor}`,
            animationDuration: `${Math.max(1.8, spec.burstIntervalMs / 1000)}s`,
          }}
        />
      )}
    </div>
  )
}
