export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="7"
        className="fill-primary"
      />
      <path
        d="M7.5 19.5V8.5H10.1L14 14.4L17.9 8.5H20.5V19.5H18.1V12.5L14.7 17.5H13.3L9.9 12.5V19.5H7.5Z"
        className="fill-primary-foreground"
      />
    </svg>
  );
}
