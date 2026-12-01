import type { Feature } from '@/shared/api'

interface Props {
  feature: Feature
}

export const FeatureChip = ({ feature }: Props) => (
  <span
    className="max-w-[6.5rem] min-w-0 shrink truncate rounded-md border border-(--feature)/30 bg-(--feature)/18 px-[0.4rem] py-[0.1rem] text-[0.68rem] font-bold text-[color-mix(in_oklab,var(--feature)_85%,white)]"
    style={{ '--feature': feature.color }}
  >
    {feature.name}
  </span>
)
