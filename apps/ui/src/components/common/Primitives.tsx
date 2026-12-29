import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`forge-card rounded-2xl p-4 ${className}`}>{children}</section>;
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "teal" | "amber" | "rose" | "sky";
}) {
  const styles: Record<string, string> = {
    neutral: "border-white/10 bg-white/[0.04] text-zinc-300",
    teal: "border-teal-400/25 bg-teal-400/10 text-teal-200",
    amber: "border-amber-400/25 bg-amber-400/10 text-amber-200",
    rose: "border-rose-400/25 bg-rose-400/10 text-rose-200",
    sky: "border-sky-400/25 bg-sky-400/10 text-sky-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...rest
}: ButtonProps) {
  const variants = {
    primary:
      "bg-teal-400 text-[#041417] font-semibold hover:bg-teal-300 shadow-[0_0_20px_rgba(45,212,191,0.22)]",
    secondary: "border border-white/10 bg-white/[0.04] text-zinc-100 hover:bg-white/[0.08]",
    ghost: "text-zinc-300 hover:bg-white/[0.06] hover:text-white",
    danger: "border border-rose-400/25 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg",
    md: "h-9 px-3.5 text-sm rounded-xl",
  };
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
    />
  );
}

export function ProgressBar({
  percent,
  color = "#2dd4bf",
}: {
  percent: number;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-zinc-400">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 rounded-xl border border-white/10 bg-black/35 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
      />
    </label>
  );
}
