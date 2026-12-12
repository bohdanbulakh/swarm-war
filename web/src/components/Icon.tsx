const paths = {
  back: { d: 'M15 18l-6-6 6-6', width: 2.5 },
  check: { d: 'M5 12.5l4.5 4.5L19 7.5', width: 3 },
};

/** A line icon in the text colour, sized to the text. */
export default function Icon({ name }: { name: keyof typeof paths }) {
  const { d, width } = paths[name];
  return (
    <svg className="size-[1.1em] flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
