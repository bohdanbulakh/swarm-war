/** The cream card every screen sits on. size: narrow | wide (default: medium). */
export default function Card({ size, className = '', as: Tag = 'div', children, ...props }) {
  return (
    <Tag className={['card', size, className].filter(Boolean).join(' ')} {...props}>
      {children}
    </Tag>
  );
}
