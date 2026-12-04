/** Tokens de interfaz (clases). Negro es la base; verde/ámbar/rojo solo para estado. */
export const UI = {
  card: "rounded-2xl border border-gray-100 bg-white shadow-sm",
  control: "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10",
  title: "text-2xl font-black tracking-tight text-gray-900",
  page: "mx-auto max-w-5xl p-4 md:p-6",
  pageWide: "mx-auto max-w-6xl p-4 md:p-6",
  pageTitle: "text-xl font-semibold text-gray-900",
  label: "text-xs font-bold text-gray-700",
  hint: "text-[11px] text-gray-500",
  button: "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors disabled:pointer-events-none disabled:opacity-50",
  buttonTone: {
    primary: "bg-gray-900 text-white hover:bg-gray-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    secondary: "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
    ghost: "text-gray-600 hover:bg-gray-100",
    danger: "text-gray-400 hover:bg-red-50 hover:text-red-600",
  },
} as const;
