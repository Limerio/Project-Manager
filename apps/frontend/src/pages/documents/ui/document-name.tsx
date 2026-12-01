interface Props {
  name: string
}

export const DocumentName = ({ name }: Props) => (
  <h2 className="py-[0.15rem] text-[1.2rem] leading-[1.35] font-[650] tracking-[-0.02em] wrap-anywhere">
    {name}
  </h2>
)
