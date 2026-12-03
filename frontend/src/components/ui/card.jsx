// `as` lets a page pass motion.div and keep its animation props.
export default function Card({
  as: Tag = "div",
  className = "",
  children,
  ...props
}) {
  return (
    <Tag
      className={`rounded-3xl bg-[#EEF0F7] p-4 sm:p-6 ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
